from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from database import engine
from services.auth import get_current_user

router = APIRouter(prefix="/authors", tags=["Author Publication History"], dependencies=[Depends(get_current_user)])

# List authors of the current user’s bookmarked papers.
@router.get("/")
def list_authors(q: str = "", limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0), user_id: int = Depends(get_current_user)):
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT a.author_id, a.author_name, COUNT(DISTINCT pa.paper_id) AS paper_count
            FROM author a JOIN paper_author pa ON a.author_id = pa.author_id
            JOIN bookmarks b ON b.paper_id = pa.paper_id
            WHERE b.user_id = :user_id AND a.author_name LIKE :q GROUP BY a.author_id, a.author_name
            ORDER BY a.author_name, a.author_id LIMIT :limit OFFSET :offset
        """), {"user_id": user_id, "q": "%" + q.strip() + "%", "limit": limit, "offset": offset}).mappings().all()
    return {"authors": [dict(row) for row in rows]}

# Retrieve publications linked to a particular author.
@router.get("/{author_id}/papers")
def author_papers(author_id: int):
    with engine.connect() as connection:
        author = connection.execute(text("SELECT * FROM author WHERE author_id = :id"), {"id": author_id}).mappings().first()
        if not author:
            raise HTTPException(404, "Author not found.")
        rows = connection.execute(text("""
            SELECT p.*, pa.author_pos FROM academic_paper p JOIN paper_author pa ON p.paper_id = pa.paper_id
            WHERE pa.author_id = :id ORDER BY p.publication_year DESC, p.paper_id DESC
        """), {"id": author_id}).mappings().all()
    return {"author": dict(author), "papers": [dict(row) for row in rows]}


# Search Crossref by author name without importing papers into the catalogue.
@router.get("/external")
def external_publications(q: str = Query(..., min_length=2, max_length=200),
                          offset: int = Query(0, ge=0, le=9900)):
    import requests
    from services.crossref import search_crossref
    name = q.strip()
    if len(name) < 2:
        raise HTTPException(400, "Enter an author name.")
    try:
        papers = search_crossref("", 20, author=name, offset=offset)
    except (requests.RequestException, ValueError, KeyError):
        raise HTTPException(502, "Could not retrieve publications from Crossref. Try again.")
    # Crossref ranks name matches; retain only results containing the requested name tokens.
    import unicodedata
    import re
    def tokens(value):
        value = unicodedata.normalize("NFKD", value.casefold())
        return set(re.findall(r"[^\W_]+", "".join(c for c in value if not unicodedata.combining(c))))
    wanted = tokens(name)
    matches = [p for p in papers if wanted and any(wanted <= tokens(a) for a in p["authors"])]
    return {"papers": matches, "next_offset": offset + len(papers),
            "has_more": len(papers) == 20 and offset + 20 <= 9900}
