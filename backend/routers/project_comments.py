
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from sqlalchemy import text

from database import engine
from services.auth import get_current_user

# Reuse the project access checks from our Projects feature
from routers.projects import get_project, check_project_access


# Create a router for project paper comments
router = APIRouter(
    prefix="/project-comments",
    tags=["Project Paper Comments"]
)


# Define the information needed to create a comment
class CommentCreate(BaseModel):
    project_id: int
    paper_id: int
    comment_content: str = Field(..., min_length=1)


# Define the information needed to edit a comment
class CommentUpdate(BaseModel):
    comment_content: str = Field(..., min_length=1)


# Find an existing comment using its ID
def get_comment(connection, comment_id: int):

    comment = connection.execute(
        text("""
            SELECT
                comment_id,
                user_id,
                project_id,
                paper_id,
                comment_content,
                created_at
            FROM project_comment
            WHERE comment_id = :comment_id
        """),
        {"comment_id": comment_id}
    ).fetchone()

    if not comment:
        raise HTTPException(
            status_code=404,
            detail="Comment not found."
        )

    return comment


# Check whether a paper belongs to the selected project
def check_paper_in_project(connection, project_id: int, paper_id: int):

    paper = connection.execute(
        text("""
            SELECT project_id, paper_id
            FROM project_paper
            WHERE project_id = :project_id
            AND paper_id = :paper_id
        """),
        {
            "project_id": project_id,
            "paper_id": paper_id
        }
    ).fetchone()

    if not paper:
        raise HTTPException(
            status_code=404,
            detail="This academic paper is not part of this project."
        )


# =========================================
# CREATE A COMMENT
# =========================================

@router.post("/")
def create_comment(
    comment: CommentCreate,
    user_id: int = Depends(get_current_user)
):

    # Remove unnecessary spaces from the comment
    comment_content = comment.comment_content.strip()

    if not comment_content:
        raise HTTPException(
            status_code=400,
            detail="Comment cannot be empty."
        )

    # Connect to the database
    with engine.begin() as connection:

        # Find the project
        project = get_project(connection, comment.project_id)

        # Only project members and the owner can comment
        check_project_access(connection, project, user_id)

        # Make sure the paper belongs to this project
        check_paper_in_project(
            connection,
            comment.project_id,
            comment.paper_id
        )

        # Generate a new comment ID
        comment_id = connection.execute(
            text("""
                SELECT COALESCE(MAX(comment_id), 0) + 1
                FROM project_comment
            """)
        ).fetchone()[0]

        # Save the comment in the database
        connection.execute(
            text("""
                INSERT INTO project_comment
                (comment_id, user_id, project_id, paper_id, comment_content)
                VALUES
                (:comment_id, :user_id, :project_id, :paper_id, :comment_content)
            """),
            {
                "comment_id": comment_id,
                "user_id": user_id,
                "project_id": comment.project_id,
                "paper_id": comment.paper_id,
                "comment_content": comment_content
            }
        )

    return {
        "message": "Comment created successfully!",
        "comment_id": comment_id,
        "user_id": user_id,
        "project_id": comment.project_id,
        "paper_id": comment.paper_id,
        "comment_content": comment_content
    }


# =========================================
# VIEW ALL COMMENTS ON A PROJECT PAPER
# =========================================

@router.get("/projects/{project_id}/papers/{paper_id}")
def get_paper_comments(
    project_id: int,
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find the project
        project = get_project(connection, project_id)

        # Only project members and the owner can view comments
        check_project_access(connection, project, user_id)

        # Make sure the paper belongs to this project
        check_paper_in_project(connection, project_id, paper_id)

        # Get all comments and the names of their authors
        result = connection.execute(
            text("""
                SELECT
                    project_comment.comment_id,
                    project_comment.user_id,
                    `user`.full_name AS author_name,
                    project_comment.project_id,
                    project_comment.paper_id,
                    project_comment.comment_content,
                    project_comment.created_at

                FROM project_comment

                JOIN `user`
                ON project_comment.user_id = `user`.user_id

                WHERE project_comment.project_id = :project_id
                AND project_comment.paper_id = :paper_id

                ORDER BY project_comment.created_at ASC
            """),
            {
                "project_id": project_id,
                "paper_id": paper_id
            }
        )

        # Get all matching comments
        comments = result.mappings().all()

    return {
        "project_id": project_id,
        "paper_id": paper_id,
        "total_comments": len(comments),
        "comments": [dict(comment) for comment in comments]
    }


# =========================================
# VIEW ONE COMMENT
# =========================================

@router.get("/{comment_id}")
def get_comment_details(
    comment_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find the requested comment
        comment = get_comment(connection, comment_id)

        # Find the project associated with this comment
        project = get_project(connection, comment.project_id)

        # Only project members and the owner can view it
        check_project_access(connection, project, user_id)

        # Get the comment together with its author's name
        result = connection.execute(
            text("""
                SELECT
                    project_comment.comment_id,
                    project_comment.user_id,
                    `user`.full_name AS author_name,
                    project_comment.project_id,
                    project_comment.paper_id,
                    project_comment.comment_content,
                    project_comment.created_at

                FROM project_comment

                JOIN `user`
                ON project_comment.user_id = `user`.user_id

                WHERE project_comment.comment_id = :comment_id
            """),
            {"comment_id": comment_id}
        )

        comment_details = result.mappings().first()

    return dict(comment_details)


# =========================================
# EDIT YOUR OWN COMMENT
# =========================================

@router.put("/{comment_id}")
def update_comment(
    comment_id: int,
    updated_comment: CommentUpdate,
    user_id: int = Depends(get_current_user)
):

    # Remove unnecessary spaces from the updated comment
    comment_content = updated_comment.comment_content.strip()

    if not comment_content:
        raise HTTPException(
            status_code=400,
            detail="Comment cannot be empty."
        )

    # Connect to the database
    with engine.begin() as connection:

        # Find the comment
        comment = get_comment(connection, comment_id)

        # Find the project associated with the comment
        project = get_project(connection, comment.project_id)

        # Check whether the user still belongs to the project
        check_project_access(connection, project, user_id)

        # Only the person who wrote the comment can edit it
        if comment.user_id != user_id:
            raise HTTPException(
                status_code=403,
                detail="You can only edit your own comments."
            )

        # Save the updated comment
        connection.execute(
            text("""
                UPDATE project_comment
                SET comment_content = :comment_content
                WHERE comment_id = :comment_id
            """),
            {
                "comment_content": comment_content,
                "comment_id": comment_id
            }
        )

    return {
        "message": "Comment updated successfully!",
        "comment_id": comment_id,
        "comment_content": comment_content
    }


# =========================================
# DELETE YOUR OWN COMMENT
# =========================================

@router.delete("/{comment_id}")
def delete_comment(
    comment_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Find the comment
        comment = get_comment(connection, comment_id)

        # Find the project associated with the comment
        project = get_project(connection, comment.project_id)

        # Check whether the user still belongs to the project
        check_project_access(connection, project, user_id)

        # Only the person who wrote the comment can delete it
        if comment.user_id != user_id:
            raise HTTPException(
                status_code=403,
                detail="You can only delete your own comments."
            )

        # Delete the comment
        connection.execute(
            text("""
                DELETE FROM project_comment
                WHERE comment_id = :comment_id
            """),
            {"comment_id": comment_id}
        )

    return {
        "message": "Comment deleted successfully!",
        "comment_id": comment_id
    }
