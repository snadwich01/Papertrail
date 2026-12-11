
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import List, Optional
import requests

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
    q: str = Query(..., min_length=2),
    limit: int = Query(10, ge=1, le=20)
):

    try:
        # Search Crossref using our existing function
        papers = search_crossref(q, limit)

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

            # Check whether the paper already exists
            if paper.doi:

                existing_paper = connection.execute(
                    text("""
                        SELECT paper_id
                        FROM academic_paper
                        WHERE doi = :doi
                    """),
                    {"doi": paper.doi}
                ).fetchone()

            else:

                # If there is no DOI, check the exact title
                existing_paper = connection.execute(
                    text("""
                        SELECT paper_id
                        FROM academic_paper
                        WHERE title = :title
                        LIMIT 1
                    """),
                    {"title": paper.title}
                ).fetchone()

            # If the paper already exists, do not insert it again
            if existing_paper:

                return {
                    "message": "Paper already exists!",
                    "paper_id": existing_paper[0]
                }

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
            for author_name in paper.authors:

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
            "title": paper.title
        }

    except Exception as error:

        # Return an error if something goes wrong
        raise HTTPException(
            status_code=500,
            detail=f"Could not save paper: {str(error)}"
        )


# Search for papers already saved in our database
@router.get("/local-search")
def search_local_papers(
    q: str = Query(..., min_length=2),
    limit: int = Query(10, ge=1, le=50)
):

    try:
        # Connect to our database
        with engine.connect() as connection:

            # Search paper titles, DOIs and author names
            result = connection.execute(
                text("""
                    SELECT DISTINCT
                        academic_paper.paper_id,
                        academic_paper.title,
                        academic_paper.publication_year,
                        academic_paper.doi,
                        academic_paper.publication_type,
                        academic_paper.original_link

                    FROM academic_paper

                    LEFT JOIN paper_author
                    ON academic_paper.paper_id = paper_author.paper_id

                    LEFT JOIN author
                    ON paper_author.author_id = author.author_id

                    WHERE academic_paper.title LIKE :search
                    OR academic_paper.doi LIKE :search
                    OR author.author_name LIKE :search

                    ORDER BY academic_paper.publication_year DESC

                    LIMIT :limit
                """),
                {
                    "search": "%" + q + "%",
                    "limit": limit
                }
            )

            # Get all matching papers
            papers = result.mappings().all()

        # Convert database results into a list of dictionaries
        papers = [dict(paper) for paper in papers]

        return {
            "search_query": q,
            "total_results": len(papers),
            "papers": papers
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not search database: {str(error)}"
        )
