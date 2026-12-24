
import requests

# Crossref API address
CROSSREF_API_URL = "https://api.crossref.org/works"


# Function to search for academic papers
def search_crossref(search_query, limit=10, author=None, year_from=None, year_to=None, publication_type=None, offset=0):

    # These are the parameters we send to Crossref
    # query = what we want to search for
    # rows = maximum number of results
    params = {
        "rows": limit,
        "offset": offset
    }

    if search_query:
        params["query"] = search_query
    filters = []
    if author:
        params["query.author"] = author
    if year_from:
        filters.append(f"from-pub-date:{year_from:04d}-01-01")
    if year_to:
        filters.append(f"until-pub-date:{year_to:04d}-12-31")
    if publication_type:
        filters.append(f"type:{publication_type}")
    if filters:
        params["filter"] = ",".join(filters)

    # Send a request to Crossref
    response = requests.get(
        CROSSREF_API_URL,
        params=params,
        timeout=20
    )

    # Check if the request was successful
    response.raise_for_status()

    # Convert the response into Python data
    data = response.json()

    # Get the list of papers returned by Crossref
    items = data["message"]["items"]

    # This list will store the papers we find
    papers = []

    # Go through each paper returned by Crossref
    for item in items:

        # Get the paper title
        titles = item.get("title", [])

        if titles:
            title = titles[0]
        else:
            title = "Unknown title"

        # Get the authors of the paper
        authors = []

        for author in item.get("author", []):

            # Get the author's first and last name
            first_name = author.get("given", "")
            last_name = author.get("family", "")

            # Combine the first and last name
            full_name = first_name + " " + last_name
            full_name = full_name.strip()

            # Add the name to our authors list
            if full_name:
                authors.append(full_name)

        # Get the publication year
        year = None

        # Try to get the print publication date first
        publication_date = item.get("published-print")

        # If unavailable, try the online publication date
        if not publication_date:
            publication_date = item.get("published-online")

        # If both are unavailable, use the record creation date
        if not publication_date:
            publication_date = item.get("created")

        # Extract the year from the date
        if publication_date:
            date_parts = publication_date.get("date-parts", [])

            if date_parts and date_parts[0]:
                year = date_parts[0][0]

        # Get the journal name
        journals = item.get("container-title", [])

        if journals:
            journal = journals[0]
        else:
            journal = None

        # Store all the information about this paper
        paper = {
            "title": title,
            "authors": authors,
            "publication_year": year,
            "doi": item.get("DOI"),
            "publication_type": item.get("type"),
            "journal": journal,
            "original_link": item.get("URL")
        }

        # Add this paper to our results list
        papers.append(paper)

    # Return all the papers we found
    return papers
