"""Shared Crossref lookups for Discover, author history and citations."""
import os
import re
import time
from functools import lru_cache
from threading import local
from urllib.parse import quote

import requests

CROSSREF_API_URL = "https://api.crossref.org/works"
SEARCH_FIELDS = "title,author,published-print,published-online,created,DOI,type,container-title,URL"
DOI_PATTERN = re.compile(r"(?:https?://(?:dx\.)?doi\.org/|doi:\s*)?(10\.\d{4,9}/\S+)", re.I)
worker = local()


def _request(url, params, timeout):
    # Each FastAPI worker thread can reuse its own connection for later requests.
    if not hasattr(worker, "session"):
        worker.session = requests.Session()
        worker.session.headers["User-Agent"] = "PaperTrail/1.0"

    # Optional project contact. Do not send the signed-in user's email.
    contact = os.getenv("CROSSREF_MAILTO", "").strip()
    if contact:
        params["mailto"] = contact

    response = worker.session.get(url, params=params, timeout=timeout)
    response.raise_for_status()
    return response.json()["message"]


def _cache_window():
    # A new key every five minutes makes the next lookup refresh old results.
    return int(time.monotonic() // 300)


def _paper(item):
    """Convert a Crossref work to the short record the interface expects."""
    authors = []
    for author in item.get("author", []):
        name = f"{author.get('given', '')} {author.get('family', '')}".strip()
        if name:
            authors.append(name)

    year = None
    for field in ("published-print", "published-online", "created"):
        parts = item.get(field, {}).get("date-parts", [])
        if parts and parts[0]:
            year = parts[0][0]
            break

    return {
        "title": (item.get("title") or ["Unknown title"])[0],
        "authors": authors,
        "publication_year": year,
        "doi": item.get("DOI"),
        "publication_type": item.get("type"),
        "journal": (item.get("container-title") or [None])[0],
        "original_link": item.get("URL")
    }


# Cache only the small, public records. Exceptions are never cached.
@lru_cache(maxsize=64)
def _search_page(options, window):
    message = _request(CROSSREF_API_URL, dict(options), timeout=20)
    return [_paper(item) for item in message["items"]], int(message["total-results"])


@lru_cache(maxsize=64)
def _doi_record(doi, window):
    url = CROSSREF_API_URL + "/" + quote(doi, safe="")
    item = _request(url, {}, timeout=8)
    # Do not keep long reference lists and abstracts in memory.
    fields = SEARCH_FIELDS.split(",") + [
        "published", "issued", "volume", "issue", "page", "publisher", "article-number"
    ]
    return {key: item[key] for key in fields if key in item}


def get_doi_metadata(doi):
    return _doi_record(doi.strip().lower(), _cache_window())


def search_crossref_page(search_query, limit=10, author=None, year_from=None,
                         year_to=None, publication_type=None, offset=0):
    query = search_query.strip()
    author = (author or "").strip()

    # An exact DOI identifies one paper. Filtered searches still use the list API.
    match = DOI_PATTERN.fullmatch(query)
    if match and not (author or year_from or year_to or publication_type):
        try:
            item = get_doi_metadata(match.group(1))
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 404:
                return [], 0
            raise
        return ([] if offset else [_paper(item)]), 1

    params = {"rows": limit, "offset": offset, "select": SEARCH_FIELDS}
    if query:
        params["query"] = query
    if author:
        params["query.author"] = author
    filters = []
    if year_from:
        filters.append(f"from-pub-date:{year_from:04d}-01-01")
    if year_to:
        filters.append(f"until-pub-date:{year_to:04d}-12-31")
    if publication_type:
        filters.append(f"type:{publication_type}")
    if filters:
        params["filter"] = ",".join(filters)

    # The page, its size and every active filter are part of the cache key.
    return _search_page(tuple(params.items()), _cache_window())


def search_crossref(search_query, limit=10, author=None, year_from=None,
                    year_to=None, publication_type=None, offset=0):
    # Author history uses the same requests but only needs the list.
    papers, _ = search_crossref_page(
        search_query, limit, author, year_from, year_to, publication_type, offset
    )
    return papers
