from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field

from sqlalchemy import text
from database import engine

from services.auth import get_current_user


# Create a router for personal notes
router = APIRouter(
    prefix="/notes",
    tags=["Personal Notes"]
)


# Define the information needed to create or edit a note
class NoteCreate(BaseModel):
    note_content: str = Field(..., min_length=1, max_length=10000)


# =========================================
# CREATE A PERSONAL NOTE
# =========================================

@router.post("/{paper_id}")
def create_note(
    paper_id: int,
    note: NoteCreate,
    user_id: int = Depends(get_current_user)
):

    # Remove unnecessary spaces from the note
    note_content = note.note_content.strip()

    if not note_content:
        raise HTTPException(
            status_code=400,
            detail="Note cannot be empty."
        )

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

        # Check whether the user has bookmarked this paper
        bookmark = connection.execute(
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

        if not bookmark:
            raise HTTPException(
                status_code=403,
                detail="Bookmark this paper before creating a note."
            )

        # Check whether the user already has a note for this paper
        existing_note = connection.execute(
            text("""
                SELECT note_id
                FROM notes
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        ).fetchone()

        if existing_note:
            raise HTTPException(
                status_code=409,
                detail="You already have a note for this paper."
            )

        # Generate a new note ID
        note_id = connection.execute(
            text("""
                SELECT COALESCE(MAX(note_id), 0) + 1
                FROM notes
            """)
        ).fetchone()[0]

        # Insert the note into the database
        connection.execute(
            text("""
                INSERT INTO notes
                (note_id, user_id, paper_id, note_content)
                VALUES
                (:note_id, :user_id, :paper_id, :note_content)
            """),
            {
                "note_id": note_id,
                "user_id": user_id,
                "paper_id": paper_id,
                "note_content": note_content
            }
        )

    return {
        "message": "Note created successfully!",
        "note_id": note_id,
        "paper_id": paper_id
    }


# =========================================
# VIEW A PERSONAL NOTE
# =========================================

@router.get("/{paper_id}")
def get_note(
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find the note belonging to this user and paper
        result = connection.execute(
            text("""
                SELECT
                    note_id,
                    paper_id,
                    note_content,
                    created_at,
                    updated_at

                FROM notes

                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        )

        note = result.mappings().first()

    # Check whether the user has written a note
    if not note:
        raise HTTPException(
            status_code=404,
            detail="Note not found."
        )

    return dict(note)



# =========================================
# UPDATE A PERSONAL NOTE
# =========================================

@router.put("/{paper_id}")
def update_note(
    paper_id: int,
    note: NoteCreate,
    user_id: int = Depends(get_current_user)
):

    # Remove unnecessary spaces from the note
    note_content = note.note_content.strip()

    if not note_content:
        raise HTTPException(
            status_code=400,
            detail="Note cannot be empty."
        )

    # Connect to the database
    with engine.begin() as connection:

        # Check whether this user has a note for this paper
        existing_note = connection.execute(
            text("""
                SELECT note_id
                FROM notes
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        ).fetchone()

        if not existing_note:
            raise HTTPException(
                status_code=404,
                detail="Note not found."
            )

        # Update the note content
        connection.execute(
            text("""
                UPDATE notes
                SET note_content = :note_content
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "note_content": note_content,
                "user_id": user_id,
                "paper_id": paper_id
            }
        )

    return {
        "message": "Note updated successfully!",
        "paper_id": paper_id
    }


# =========================================
# DELETE A PERSONAL NOTE
# =========================================

@router.delete("/{paper_id}")
def delete_note(
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Check whether this user has a note for this paper
        existing_note = connection.execute(
            text("""
                SELECT note_id
                FROM notes
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        ).fetchone()

        if not existing_note:
            raise HTTPException(
                status_code=404,
                detail="Note not found."
            )

        # Delete the note
        connection.execute(
            text("""
                DELETE FROM notes
                WHERE user_id = :user_id
                AND paper_id = :paper_id
            """),
            {
                "user_id": user_id,
                "paper_id": paper_id
            }
        )

    return {
        "message": "Note deleted successfully!",
        "paper_id": paper_id
    }