
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database import engine
from services.auth import get_current_user


# Create the Research Topics router
router = APIRouter(
    prefix="/research-topics",
    tags=["Research Topics"]
)


# Define the information needed to create a topic
class ResearchTopicCreate(BaseModel):
    topic_name: str = Field(..., min_length=2, max_length=100)


# Define the information needed to connect a paper to a topic
class PaperTopicCreate(BaseModel):
    paper_id: int = Field(..., gt=0)


# Reject missing topics and topics belonging to another account in the same way.
def require_owned_topic(connection, topic_id, user_id):
    topic = connection.execute(text("""
        SELECT topic_id, topic_name FROM research_topic
        WHERE topic_id = :topic_id AND owner_user_id = :user_id
    """), {"topic_id": topic_id, "user_id": user_id}).fetchone()
    if not topic:
        raise HTTPException(404, "Research topic not found.")
    return topic


# Create a new personal research topic
@router.post("/")
def create_research_topic(
    topic: ResearchTopicCreate,
    user_id: int = Depends(get_current_user)
):

    # Remove unnecessary spaces from the topic name
    topic_name = topic.topic_name.strip()

    # Prevent empty topic names
    if len(topic_name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Topic name must contain at least two characters."
        )

    # Connect to the database
    with engine.begin() as connection:

        # Check whether this topic already exists
        existing_topic = connection.execute(
            text("""
                SELECT topic_id
                FROM research_topic
                WHERE owner_user_id = :user_id
                AND LOWER(topic_name) = LOWER(:topic_name)
            """),
            {"topic_name": topic_name, "user_id": user_id}
        ).fetchone()

        # Prevent duplicate topics
        if existing_topic:
            raise HTTPException(
                status_code=409,
                detail="This research topic already exists."
            )

        # Generate a new topic ID
        topic_id = connection.execute(
            text("""
                SELECT COALESCE(MAX(topic_id), 0) + 1
                FROM research_topic
            """)
        ).scalar()

        # Store the owner from the verified token, never from request JSON.
        try:
            connection.execute(text("""
                INSERT INTO research_topic (topic_id, topic_name, owner_user_id)
                VALUES (:topic_id, :topic_name, :user_id)
            """), {"topic_id": topic_id, "topic_name": topic_name, "user_id": user_id})
        except IntegrityError:
            raise HTTPException(409, "Topic could not be created. Check for a duplicate name or try again.")

    # Return the newly created topic
    return {
        "message": "Research topic created successfully!",
        "topic_id": topic_id,
        "topic_name": topic_name
    }


# Get the signed-in user's topics and their paper counts
@router.get("/")
def get_research_topics(
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find owned topics and count their associated papers
        result = connection.execute(
            text("""
                SELECT
                    research_topic.topic_id,
                    research_topic.topic_name,
                    COUNT(paper_topic.paper_id) AS paper_count
                FROM research_topic
                LEFT JOIN paper_topic
                    ON research_topic.topic_id = paper_topic.topic_id
                WHERE research_topic.owner_user_id = :user_id
                GROUP BY
                    research_topic.topic_id,
                    research_topic.topic_name
                ORDER BY research_topic.topic_name
            """), {"user_id": user_id}
        )

        topics = [dict(row._mapping) for row in result.fetchall()]

    # Return personal research topics
    return {
        "total_topics": len(topics),
        "topics": topics
    }


# Get details about one research topic
@router.get("/{topic_id}")
def get_research_topic(
    topic_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find the topic and count its associated papers
        topic = connection.execute(
            text("""
                SELECT
                    research_topic.topic_id,
                    research_topic.topic_name,
                    COUNT(paper_topic.paper_id) AS paper_count
                FROM research_topic
                LEFT JOIN paper_topic
                    ON research_topic.topic_id = paper_topic.topic_id
                WHERE research_topic.topic_id = :topic_id
                AND research_topic.owner_user_id = :user_id
                GROUP BY
                    research_topic.topic_id,
                    research_topic.topic_name
            """),
            {"topic_id": topic_id, "user_id": user_id}
        ).fetchone()

    # Check whether the topic exists
    if not topic:
        raise HTTPException(
            status_code=404,
            detail="Research topic not found."
        )

    # Return the topic details
    return dict(topic._mapping)


# Delete a personal research topic and its paper-topic links.
@router.delete("/{topic_id}")
def delete_research_topic(
    topic_id: int,
    user_id: int = Depends(get_current_user)
):
    # Delete only topics owned by the signed-in user. Both operations run in
    # one transaction, so the topic and its associations are removed together.
    with engine.begin() as connection:
        require_owned_topic(connection, topic_id, user_id)

        # Remove associations only; the academic papers remain in the catalogue.
        connection.execute(
            text("DELETE FROM paper_topic WHERE topic_id = :topic_id"),
            {"topic_id": topic_id}
        )

        result = connection.execute(
            text("""
                DELETE FROM research_topic
                WHERE topic_id = :topic_id AND owner_user_id = :user_id
            """),
            {"topic_id": topic_id, "user_id": user_id}
        )

        if result.rowcount == 0:
            raise HTTPException(404, "Research topic not found.")

    return {
        "message": "Research topic deleted successfully.",
        "topic_id": topic_id
    }


# Get all academic papers associated with a topic
@router.get("/{topic_id}/papers")
def get_topic_papers(
    topic_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Only the owner may open this collection.
        topic = require_owned_topic(connection, topic_id, user_id)

        # Find all academic papers linked to this topic
        result = connection.execute(
            text("""
                SELECT academic_paper.*
                FROM academic_paper
                JOIN paper_topic
                    ON academic_paper.paper_id = paper_topic.paper_id
                WHERE paper_topic.topic_id = :topic_id
                ORDER BY academic_paper.paper_id
            """),
            {"topic_id": topic_id}
        )

        papers = [dict(row._mapping) for row in result.fetchall()]

    # Return all papers belonging to the topic
    return {
        "topic_id": topic[0],
        "topic_name": topic[1],
        "total_papers": len(papers),
        "papers": papers
    }


# Assign an academic paper to a research topic
@router.post("/{topic_id}/papers")
def add_paper_to_topic(
    topic_id: int,
    paper: PaperTopicCreate,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Only the owner may change this collection.
        require_owned_topic(connection, topic_id, user_id)

        # Check whether the academic paper exists
        existing_paper = connection.execute(
            text("""
                SELECT paper_id
                FROM academic_paper
                WHERE paper_id = :paper_id
            """),
            {"paper_id": paper.paper_id}
        ).fetchone()

        # Stop if the paper does not exist
        if not existing_paper:
            raise HTTPException(
                status_code=404,
                detail="Academic paper not found."
            )

        # Check whether this paper is already assigned to the topic
        existing_assignment = connection.execute(
            text("""
                SELECT paper_id
                FROM paper_topic
                WHERE paper_id = :paper_id
                AND topic_id = :topic_id
            """),
            {
                "paper_id": paper.paper_id,
                "topic_id": topic_id
            }
        ).fetchone()

        # Prevent duplicate paper-topic relationships
        if existing_assignment:
            raise HTTPException(
                status_code=409,
                detail="This paper is already assigned to this topic."
            )

        # Save the paper-topic relationship
        connection.execute(
            text("""
                INSERT INTO paper_topic (paper_id, topic_id)
                VALUES (:paper_id, :topic_id)
            """),
            {
                "paper_id": paper.paper_id,
                "topic_id": topic_id
            }
        )

    # Return a success message
    return {
        "message": "Academic paper added to research topic successfully!",
        "topic_id": topic_id,
        "paper_id": paper.paper_id
    }


# Remove an academic paper from a research topic
@router.delete("/{topic_id}/papers/{paper_id}")
def remove_paper_from_topic(
    topic_id: int,
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        require_owned_topic(connection, topic_id, user_id)

        # Delete the paper-topic relationship
        result = connection.execute(
            text("""
                DELETE FROM paper_topic
                WHERE topic_id = :topic_id
                AND paper_id = :paper_id
            """),
            {
                "topic_id": topic_id,
                "paper_id": paper_id
            }
        )

        # Check whether a relationship was actually deleted
        if result.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="This paper-topic relationship was not found."
            )

    # Return a success message
    return {
        "message": "Academic paper removed from research topic successfully!",
        "topic_id": topic_id,
        "paper_id": paper_id
    }


# Get all research topics associated with an academic paper
@router.get("/papers/{paper_id}")
def get_paper_topics(
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Check whether the academic paper exists
        existing_paper = connection.execute(
            text("""
                SELECT paper_id
                FROM academic_paper
                WHERE paper_id = :paper_id
            """),
            {"paper_id": paper_id}
        ).fetchone()

        # Stop if the paper does not exist
        if not existing_paper:
            raise HTTPException(
                status_code=404,
                detail="Academic paper not found."
            )

        # Find all topics associated with the paper
        result = connection.execute(
            text("""
                SELECT research_topic.topic_id, research_topic.topic_name
                FROM research_topic
                JOIN paper_topic
                    ON research_topic.topic_id = paper_topic.topic_id
                WHERE paper_topic.paper_id = :paper_id
                AND research_topic.owner_user_id = :user_id
                ORDER BY research_topic.topic_name
            """),
            {"paper_id": paper_id, "user_id": user_id}
        )

        topics = [dict(row._mapping) for row in result.fetchall()]

    # Return all topics belonging to the paper
    return {
        "paper_id": paper_id,
        "total_topics": len(topics),
        "topics": topics
    }
