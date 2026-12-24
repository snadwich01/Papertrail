from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from database import engine
from services.auth import get_current_user


# Project comments are visible only to members of the relevant project.
router = APIRouter(
    prefix="/project-comments",
    tags=["Project Comments"]
)


# The comment contains one general description, not separate review sections.
class ProjectCommentCreate(BaseModel):
    comment_content: str = Field(..., min_length=1, max_length=5000)


class ProjectCommentUpdate(BaseModel):
    comment_content: str = Field(..., min_length=1, max_length=5000)


# Check that the project exists and the logged-in user belongs to it.
def check_project_access(connection, project_id: int, user_id: int):

    project = connection.execute(
        text("""
            SELECT project_id, owner_user_id
            FROM project
            WHERE project_id = :project_id
        """),
        {"project_id": project_id}
    ).fetchone()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found."
        )

    # The project owner is allowed to access the project.
    if project.owner_user_id == user_id:
        return

    # Other users must be registered project members.
    membership = connection.execute(
        text("""
            SELECT user_id
            FROM project_membership
            WHERE project_id = :project_id
            AND user_id = :user_id
        """),
        {
            "project_id": project_id,
            "user_id": user_id
        }
    ).fetchone()

    if not membership:
        raise HTTPException(
            status_code=403,
            detail="You are not a member of this project."
        )


# A project comment must refer to a paper that is actually in that project.
def check_project_paper(connection, project_id: int, paper_id: int):

    project_paper = connection.execute(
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

    if not project_paper:
        raise HTTPException(
            status_code=404,
            detail="This academic paper is not part of the selected project."
        )


# =========================================
# VIEW COMMENTS FOR A PAPER IN A PROJECT
# =========================================

@router.get("/{project_id}/{paper_id}")
def get_project_comments(
    project_id: int,
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.connect() as connection:

        # Only project members can view project-specific comments.
        check_project_access(connection, project_id, user_id)
        check_project_paper(connection, project_id, paper_id)

        result = connection.execute(
            text("""
                SELECT
                    project_comment.comment_id,
                    project_comment.user_id,
                    `user`.full_name,
                    `user`.profile_picture,
                    project_comment.project_id,
                    project_comment.paper_id,
                    project_comment.comment_content,
                    project_comment.created_at

                FROM project_comment

                JOIN `user`
                ON project_comment.user_id = `user`.user_id

                WHERE project_comment.project_id = :project_id
                AND project_comment.paper_id = :paper_id

                ORDER BY project_comment.created_at ASC,
                         project_comment.comment_id ASC
            """),
            {
                "project_id": project_id,
                "paper_id": paper_id
            }
        )

        comments = result.mappings().all()

    return {
        "project_id": project_id,
        "paper_id": paper_id,
        "total_comments": len(comments),
        "comments": [dict(comment) for comment in comments]
    }


# =========================================
# ADD A COMMENT TO A PROJECT PAPER
# =========================================

@router.post("/{project_id}/{paper_id}")
def create_project_comment(
    project_id: int,
    paper_id: int,
    comment: ProjectCommentCreate,
    user_id: int = Depends(get_current_user)
):

    comment_content = comment.comment_content.strip()

    if not comment_content:
        raise HTTPException(
            status_code=400,
            detail="Comment cannot be empty."
        )

    with engine.begin() as connection:

        # Confirm that this user can access this project and paper.
        check_project_access(connection, project_id, user_id)
        check_project_paper(connection, project_id, paper_id)

        # Generate the next comment ID, following the existing database design.
        comment_id = connection.execute(
            text("""
                SELECT COALESCE(MAX(comment_id), 0) + 1
                FROM project_comment
            """)
        ).fetchone()[0]

        connection.execute(
            text("""
                INSERT INTO project_comment
                (
                    comment_id,
                    user_id,
                    project_id,
                    paper_id,
                    comment_content
                )
                VALUES
                (
                    :comment_id,
                    :user_id,
                    :project_id,
                    :paper_id,
                    :comment_content
                )
            """),
            {
                "comment_id": comment_id,
                "user_id": user_id,
                "project_id": project_id,
                "paper_id": paper_id,
                "comment_content": comment_content
            }
        )

    return {
        "message": "Project comment added successfully!",
        "comment_id": comment_id,
        "project_id": project_id,
        "paper_id": paper_id
    }


# =========================================
# EDIT THE LOGGED-IN USER'S OWN COMMENT
# =========================================

@router.put("/{comment_id}")
def update_project_comment(
    comment_id: int,
    comment: ProjectCommentUpdate,
    user_id: int = Depends(get_current_user)
):

    comment_content = comment.comment_content.strip()

    if not comment_content:
        raise HTTPException(
            status_code=400,
            detail="Comment cannot be empty."
        )

    with engine.begin() as connection:

        existing_comment = connection.execute(
            text("""
                SELECT comment_id, user_id, project_id
                FROM project_comment
                WHERE comment_id = :comment_id
            """),
            {"comment_id": comment_id}
        ).fetchone()

        if not existing_comment:
            raise HTTPException(
                status_code=404,
                detail="Project comment not found."
            )

        # The user must still belong to the project.
        check_project_access(
            connection,
            existing_comment.project_id,
            user_id
        )

        # Users may edit only comments they wrote themselves.
        if existing_comment.user_id != user_id:
            raise HTTPException(
                status_code=403,
                detail="You can only edit your own comments."
            )

        connection.execute(
            text("""
                UPDATE project_comment
                SET comment_content = :comment_content
                WHERE comment_id = :comment_id
                AND user_id = :user_id
            """),
            {
                "comment_content": comment_content,
                "comment_id": comment_id,
                "user_id": user_id
            }
        )

    return {
        "message": "Project comment updated successfully!",
        "comment_id": comment_id
    }


# =========================================
# DELETE THE LOGGED-IN USER'S OWN COMMENT
# =========================================

@router.delete("/{comment_id}")
def delete_project_comment(
    comment_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.begin() as connection:

        existing_comment = connection.execute(
            text("""
                SELECT comment_id, user_id, project_id
                FROM project_comment
                WHERE comment_id = :comment_id
            """),
            {"comment_id": comment_id}
        ).fetchone()

        if not existing_comment:
            raise HTTPException(
                status_code=404,
                detail="Project comment not found."
            )

        # The user must still belong to the project.
        check_project_access(
            connection,
            existing_comment.project_id,
            user_id
        )

        # Users may delete only comments they wrote themselves.
        if existing_comment.user_id != user_id:
            raise HTTPException(
                status_code=403,
                detail="You can only delete your own comments."
            )

        connection.execute(
            text("""
                DELETE FROM project_comment
                WHERE comment_id = :comment_id
                AND user_id = :user_id
            """),
            {
                "comment_id": comment_id,
                "user_id": user_id
            }
        )

    return {
        "message": "Project comment deleted successfully!",
        "comment_id": comment_id
    }
