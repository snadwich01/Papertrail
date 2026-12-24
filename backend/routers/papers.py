
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import List, Optional
import requests
import re
from fastapi import Depends
from services.auth import get_current_user, security
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import text
from database import engine
from services.crossref import search_crossref


# Create a router for academic papers
router = APIRouter(
    prefix="/papers",
    tags=["Academic Papers"]
)


# Define the information needed when saving a paper
class PaperCreate(BaseModel):
    title: str
    authors: List[str]
    publication_year: Optional[int] = None
    doi: Optional[str] = None
    publication_type: Optional[str] = None
    original_link: Optional[str] = None


# Search for academic papers using Crossref
@router.get("/search")
def search_papers(
    q: str = Query("", max_length=200),
    limit: int = Query(10, ge=1, le=20),
    author: Optional[str] = None,
    year_from: Optional[int] = Query(None, ge=1, le=9999),
    year_to: Optional[int] = Query(None, ge=1, le=9999),
    publication_type: Optional[str] = None
):

    if len(q.strip()) < 2 and not (author or year_from or year_to or publication_type):
        raise HTTPException(400, "Enter a search query or choose a filter.")
    if year_from and year_to and year_from > year_to:
        raise HTTPException(400, "Start year must not exceed end year.")
    try:
        # Search Crossref using our existing function
        papers = search_crossref(q, limit, author, year_from, year_to, publication_type)

        return {
            "search_query": q,
            "total_results": len(papers),
            "papers": papers
        }

    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Crossref."
        )


# Save an academic paper into our database
@router.post("/save")
def save_paper(paper: PaperCreate):

    try:
        # Connect to the database
        with engine.begin() as connection:

            # Normalize DOI and look for existing catalogue records.
            paper.doi = normalize_doi(paper.doi)
            existing_paper = find_duplicate(connection, paper.title, paper.doi)
            if existing_paper:
                return {"message": "Paper already exists!", "paper_id": existing_paper["paper_id"],
                        "duplicate": True, "matched_by": existing_paper["matched_by"]}

            # Generate a new paper ID
            paper_id = connection.execute(
                text("""
                    SELECT COALESCE(MAX(paper_id), 0) + 1
                    FROM academic_paper
                """)
            ).fetchone()[0]

            # Insert the paper into academic_paper
            connection.execute(
                text("""
                    INSERT INTO academic_paper
                    (paper_id, title, publication_year, doi,
                     publication_type, original_link)

                    VALUES
                    (:paper_id, :title, :year, :doi,
                     :publication_type, :original_link)
                """),
                {
                    "paper_id": paper_id,
                    "title": paper.title,
                    "year": paper.publication_year,
                    "doi": paper.doi,
                    "publication_type": paper.publication_type,
                    "original_link": paper.original_link
                }
            )

            # Keep track of the author's position in the paper
            author_position = 1

            # Save each author
            for author_name in dict.fromkeys(name.strip() for name in paper.authors):

                author_name = author_name.strip()

                # Skip empty author names
                if not author_name:
                    continue

                # Check whether this author already exists
                existing_author = connection.execute(
                    text("""
                        SELECT author_id
                        FROM author
                        WHERE author_name = :author_name
                        LIMIT 1
                    """),
                    {"author_name": author_name}
                ).fetchone()

                if existing_author:

                    # Use the existing author's ID
                    author_id = existing_author[0]

                else:

                    # Generate a new author ID
                    author_id = connection.execute(
                        text("""
                            SELECT COALESCE(MAX(author_id), 0) + 1
                            FROM author
                        """)
                    ).fetchone()[0]

                    # Insert the new author
                    connection.execute(
                        text("""
                            INSERT INTO author
                            (author_id, author_name)
                            VALUES (:author_id, :author_name)
                        """),
                        {
                            "author_id": author_id,
                            "author_name": author_name
                        }
                    )

                # Connect the author to the paper
                connection.execute(
                    text("""
                        INSERT INTO paper_author
                        (paper_id, author_id, author_pos)
                        VALUES (:paper_id, :author_id, :author_pos)
                    """),
                    {
                        "paper_id": paper_id,
                        "author_id": author_id,
                        "author_pos": author_position
                    }
                )

                author_position += 1

        # Return a success message
        return {
            "message": "Paper saved successfully!",
            "paper_id": paper_id,
            "title": paper.title,
            "duplicate": False
        }

    except Exception as error:

        # Return an error if something goes wrong
        raise HTTPException(
            status_code=500,
            detail=f"Could not save paper: {str(error)}"
        )


# Normalize DOI URLs and identifiers to the same representation.
def normalize_doi(doi):
    if not doi:
        return None
    doi = doi.strip().lower()
    for prefix in ("https://doi.org/", "http://doi.org/", "https://dx.doi.org/", "http://dx.doi.org/", "doi:"):
        if doi.startswith(prefix):
            doi = doi[len(prefix):].strip()
            break
    return doi or None


# Match DOI first; use title when either record lacks a DOI.
def find_duplicate(connection, title, doi):
    if doi:
        row = connection.execute(text("SELECT paper_id, title FROM academic_paper WHERE LOWER(TRIM(doi)) = :doi LIMIT 1"), {"doi": doi}).mappings().first()
        if row:
            return {**dict(row), "matched_by": "DOI"}
    row = connection.execute(text("""
        SELECT paper_id, title FROM academic_paper
        WHERE LOWER(TRIM(title)) = LOWER(TRIM(:title))
        AND (:doi IS NULL OR doi IS NULL OR TRIM(doi) = '')
        ORDER BY paper_id LIMIT 1
    """), {"title": title, "doi": doi}).mappings().first()
    return {**dict(row), "matched_by": "title"} if row else None


# Search the local catalogue with optional combined filters.
@router.get("/local-search")
def search_local_papers(
    q: str = Query("", max_length=200),
    limit: int = Query(10, ge=1, le=50),
    author: Optional[str] = None,
    year_from: Optional[int] = Query(None, ge=1, le=9999),
    year_to: Optional[int] = Query(None, ge=1, le=9999),
    publication_type: Optional[str] = None,
    topic_id: Optional[int] = None,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
):
    """
    Search papers already stored in the PaperTrail catalogue.

    Keyword behaviour:
    - Case-insensitive across database collations.
    - Every supplied word must match somewhere in the title, DOI, or author list.
    - Words may appear in any order and do not need to be adjacent.
    - The complete query is also checked, which helps with DOI and phrase searches.
    """
    if year_from and year_to and year_from > year_to:
        raise HTTPException(400, "Start year must not exceed end year.")

    user_id = get_current_user(credentials) if topic_id is not None else None

    # Build a parameterized, case-insensitive search expression. Using LOWER()
    # explicitly avoids relying on the database/table collation.
    query_text = q.strip().casefold()
    search_params = {}
    if query_text:
        phrase_key = "search_phrase"
        search_params[phrase_key] = f"%{query_text}%"

        phrase_condition = f"""
            (
                LOWER(COALESCE(p.title, '')) LIKE :{phrase_key}
                OR LOWER(COALESCE(p.doi, '')) LIKE :{phrase_key}
                OR EXISTS (
                    SELECT 1
                    FROM paper_author pa
                    JOIN author a ON a.author_id = pa.author_id
                    WHERE pa.paper_id = p.paper_id
                      AND LOWER(COALESCE(a.author_name, '')) LIKE :{phrase_key}
                )
            )
        """

        # Token matching makes "french fries" work even if the words appear
        # separately or in a different order in the stored metadata.
        search_terms = list(dict.fromkeys(
            re.findall(r"[^\W_]+", query_text, flags=re.UNICODE)
        ))
        term_conditions = []

        for index, term in enumerate(search_terms):
            parameter_name = f"search_term_{index}"
            search_params[parameter_name] = f"%{term}%"
            term_conditions.append(f"""
                (
                    LOWER(COALESCE(p.title, '')) LIKE :{parameter_name}
                    OR LOWER(COALESCE(p.doi, '')) LIKE :{parameter_name}
                    OR EXISTS (
                        SELECT 1
                        FROM paper_author pa
                        JOIN author a ON a.author_id = pa.author_id
                        WHERE pa.paper_id = p.paper_id
                          AND LOWER(COALESCE(a.author_name, '')) LIKE :{parameter_name}
                    )
                )
            """)

        if term_conditions:
            keyword_condition = " AND ".join(term_conditions)
            search_condition = f"({phrase_condition} OR ({keyword_condition}))"
        else:
            search_condition = phrase_condition
    else:
        search_condition = "1 = 1"

    search_params.update({
        "author": f"%{author.strip().casefold()}%" if author and author.strip() else None,
        "year_from": year_from,
        "year_to": year_to,
        "publication_type": publication_type,
        "topic_id": topic_id,
        "user_id": user_id,
        "limit": limit
    })

    with engine.connect() as connection:
        if topic_id is not None:
            owned = connection.execute(
                text("""
                    SELECT topic_id
                    FROM research_topic
                    WHERE topic_id = :topic_id
                      AND owner_user_id = :user_id
                """),
                {"topic_id": topic_id, "user_id": user_id}
            ).fetchone()
            if not owned:
                raise HTTPException(404, "Research topic not found.")

        rows = connection.execute(text(f"""
            SELECT p.*
            FROM academic_paper p
            WHERE {search_condition}
              AND (
                  :author IS NULL
                  OR EXISTS (
                      SELECT 1
                      FROM paper_author pa
                      JOIN author a ON a.author_id = pa.author_id
                      WHERE pa.paper_id = p.paper_id
                        AND LOWER(COALESCE(a.author_name, '')) LIKE :author
                  )
              )
              AND (:year_from IS NULL OR p.publication_year >= :year_from)
              AND (:year_to IS NULL OR p.publication_year <= :year_to)
              AND (:publication_type IS NULL OR p.publication_type = :publication_type)
              AND (
                  :topic_id IS NULL
                  OR EXISTS (
                      SELECT 1
                      FROM paper_topic pt
                      JOIN research_topic rt ON rt.topic_id = pt.topic_id
                      WHERE pt.paper_id = p.paper_id
                        AND pt.topic_id = :topic_id
                        AND rt.owner_user_id = :user_id
                  )
              )
            ORDER BY p.publication_year DESC, p.paper_id DESC
            LIMIT :limit
        """), search_params).mappings().all()

        papers = [dict(row) for row in rows]
        for paper in papers:
            paper["authors"] = connection.execute(text("""
                SELECT a.author_name
                FROM paper_author pa
                JOIN author a ON a.author_id = pa.author_id
                WHERE pa.paper_id = :id
                ORDER BY pa.author_pos
            """), {"id": paper["paper_id"]}).scalars().all()

    return {
        "search_query": q,
        "total_results": len(papers),
        "papers": papers
    }


# Bookmark a paper for the logged-in user
@router.post("/{paper_id}/bookmark")
def bookmark_paper(
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Check whether the paper exists
        paper = connection.execute(
            text("""
                SELECT paper_id
                FROM academic_paper
                WHERE paper_id = :paper_id
            """),
            {"paper_id": paper_id}
        ).fetchone()

        if not paper:
            raise HTTPException(
                status_code=404,
                detail="Paper not found."
            )

        # Check whether the user already bookmarked this paper
        existing_bookmark = connection.execute(
            text("""
                SELECT paper_id
                FROM bookmarks
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        ).fetchone()

        if existing_bookmark:
            return {
                "message": "This paper is already in your library.",
                "already_bookmarked": True
            }

        # Insert the bookmark
        connection.execute(
            text("""
                INSERT INTO bookmarks (user_id, paper_id)
                VALUES (:user_id, :paper_id)
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        )

    return {
        "message": "Paper saved successfully.",
        "already_bookmarked": False,
        "user_id": user_id,
        "paper_id": paper_id
    }

# View all papers bookmarked by the logged-in user
@router.get("/bookmarks")
def get_bookmarks(
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find all papers bookmarked by this user
        result = connection.execute(
            text("""
                SELECT
                    academic_paper.paper_id,
                    academic_paper.title,
                    academic_paper.publication_year,
                    academic_paper.doi,
                    academic_paper.publication_type,
                    academic_paper.original_link,
                    bookmarks.saved_at

                FROM bookmarks

                JOIN academic_paper
                ON bookmarks.paper_id = academic_paper.paper_id

                WHERE bookmarks.user_id = :user_id

                ORDER BY bookmarks.saved_at DESC
            """),
            {"user_id": user_id}
        )

        # Get all matching papers
        papers = result.mappings().all()

    return {
        "total_bookmarks": len(papers),
        "papers": [dict(paper) for paper in papers]
    }

# Remove a paper from the user's bookmarks
@router.delete("/{paper_id}/bookmark")
def remove_bookmark(
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Delete only the bookmark belonging to this user
        result = connection.execute(
            text("""
                DELETE FROM bookmarks
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        )

        # Check whether anything was deleted
        if result.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Bookmark not found."
            )

    return {
        "message": "Bookmark removed successfully!"
    }
