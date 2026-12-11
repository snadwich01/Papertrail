
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Literal
from sqlalchemy import text
from database import engine

from services.auth import get_current_user


# Create a router for paper assignments
router = APIRouter(
    prefix="/assignments",
    tags=["Review Progress"]
)


# Define the information needed to assign a paper
class AssignmentCreate(BaseModel):
    project_id: int
    paper_id: int
    assigned_to: int

# Define the available review statuses
class AssignmentStatus(BaseModel):
    status: Literal[
        "not started",
        "in progress",
        "completed"
    ]

# =========================================
# ASSIGN A PAPER TO A PROJECT MEMBER
# =========================================

@router.post("/")
def assign_paper(
    assignment: AssignmentCreate,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Check whether the project exists
        project = connection.execute(
            text("""
                SELECT owner_user_id
                FROM project
                WHERE project_id = :project_id
            """),
            {"project_id": assignment.project_id}
        ).fetchone()

        if not project:
            raise HTTPException(
                status_code=404,
                detail="Project not found."
            )

        # Only the project owner can assign papers
        if project[0] != user_id:
            raise HTTPException(
                status_code=403,
                detail="Only the project owner can assign papers."
            )

        # Check whether the selected user is a project member
        member = connection.execute(
            text("""
                SELECT user_id
                FROM project_membership
                WHERE project_id = :project_id
                AND user_id = :assigned_to
            """),
            {
                "project_id": assignment.project_id,
                "assigned_to": assignment.assigned_to
            }
        ).fetchone()

        if not member:
            raise HTTPException(
                status_code=400,
                detail="This user is not a member of the project."
            )

        # Check whether the paper belongs to the project
        paper = connection.execute(
            text("""
                SELECT paper_id
                FROM project_paper
                WHERE project_id = :project_id
                AND paper_id = :paper_id
            """),
            {
                "project_id": assignment.project_id,
                "paper_id": assignment.paper_id
            }
        ).fetchone()

        if not paper:
            raise HTTPException(
                status_code=400,
                detail="This paper has not been added to the project."
            )

        # Check whether this member already has this assignment
        existing_assignment = connection.execute(
            text("""
                SELECT assignment_id
                FROM paper_task_allocation
                WHERE project_id = :project_id
                AND paper_id = :paper_id
                AND assigned_to = :assigned_to
            """),
            {
                "project_id": assignment.project_id,
                "paper_id": assignment.paper_id,
                "assigned_to": assignment.assigned_to
            }
        ).fetchone()

        if existing_assignment:
            raise HTTPException(
                status_code=409,
                detail="This paper is already assigned to this member."
            )

        # Generate a new assignment ID
        assignment_id = connection.execute(
            text("""
                SELECT COALESCE(MAX(assignment_id), 0) + 1
                FROM paper_task_allocation
            """)
        ).fetchone()[0]

        # Insert the assignment into the database
        connection.execute(
            text("""
                INSERT INTO paper_task_allocation
                (
                    assignment_id,
                    project_id,
                    paper_id,
                    assigned_to,
                    assigned_by,
                    status
                )
                VALUES
                (
                    :assignment_id,
                    :project_id,
                    :paper_id,
                    :assigned_to,
                    :assigned_by,
                    'not started'
                )
            """),
            {
                "assignment_id": assignment_id,
                "project_id": assignment.project_id,
                "paper_id": assignment.paper_id,
                "assigned_to": assignment.assigned_to,
                "assigned_by": user_id
            }
        )

    return {
        "message": "Paper assigned successfully!",
        "assignment_id": assignment_id,
        "project_id": assignment.project_id,
        "paper_id": assignment.paper_id,
        "assigned_to": assignment.assigned_to,
        "status": "not started"
    }


# =========================================
# VIEW PAPERS ASSIGNED TO THE LOGGED-IN MEMBER
# =========================================

@router.get("/my")
def get_my_assignments(
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find all papers assigned to this user
        result = connection.execute(
            text("""
                SELECT
                    paper_task_allocation.assignment_id,
                    paper_task_allocation.project_id,
                    project.project_name,
                    paper_task_allocation.paper_id,
                    academic_paper.title,
                    academic_paper.publication_year,
                    paper_task_allocation.status,
                    paper_task_allocation.assigned_at

                FROM paper_task_allocation

                JOIN project
                ON paper_task_allocation.project_id = project.project_id

                JOIN academic_paper
                ON paper_task_allocation.paper_id = academic_paper.paper_id

                WHERE paper_task_allocation.assigned_to = :user_id

                ORDER BY paper_task_allocation.assigned_at DESC
            """),
            {"user_id": user_id}
        )

        # Get all matching assignments
        assignments = result.mappings().all()

    # Return the assignments
    return {
        "total_assignments": len(assignments),
        "assignments": [
            dict(assignment) for assignment in assignments
        ]
    }


# =========================================
# UPDATE THE REVIEW STATUS
# =========================================

@router.put("/{assignment_id}/status")
def update_assignment_status(
    assignment_id: int,
    new_status: AssignmentStatus,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.begin() as connection:

        # Check whether this assignment belongs to the logged-in user
        assignment = connection.execute(
            text("""
                SELECT assignment_id
                FROM paper_task_allocation
                WHERE assignment_id = :assignment_id
                AND assigned_to = :user_id
            """),
            {
                "assignment_id": assignment_id,
                "user_id": user_id
            }
        ).fetchone()

        # Make sure the assignment exists
        if not assignment:
            raise HTTPException(
                status_code=404,
                detail="Assignment not found."
            )

        # Update the review status
        connection.execute(
            text("""
                UPDATE paper_task_allocation
                SET status = :status
                WHERE assignment_id = :assignment_id
                AND assigned_to = :user_id
            """),
            {
                "status": new_status.status,
                "assignment_id": assignment_id,
                "user_id": user_id
            }
        )

    return {
        "message": "Review status updated successfully!",
        "assignment_id": assignment_id,
        "status": new_status.status
    }


# =========================================
# PROJECT OWNER VIEWS REVIEW PROGRESS
# =========================================

@router.get("/projects/{project_id}")
def get_project_progress(
    project_id: int,
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Check whether the project exists
        project = connection.execute(
            text("""
                SELECT project_name, owner_user_id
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

        # Only the project owner can view the progress
        if project[1] != user_id:
            raise HTTPException(
                status_code=403,
                detail="Only the project owner can view project progress."
            )

        # Get all assignments belonging to this project
        result = connection.execute(
            text("""
                SELECT
                    paper_task_allocation.assignment_id,
                    paper_task_allocation.paper_id,
                    academic_paper.title,

                    paper_task_allocation.assigned_to,
                    member.full_name AS member_name,

                    paper_task_allocation.assigned_by,
                    paper_task_allocation.status,
                    paper_task_allocation.assigned_at

                FROM paper_task_allocation

                JOIN academic_paper
                ON paper_task_allocation.paper_id = academic_paper.paper_id

                JOIN `user` AS member
                ON paper_task_allocation.assigned_to = member.user_id

                WHERE paper_task_allocation.project_id = :project_id

                ORDER BY paper_task_allocation.assigned_at DESC
            """),
            {"project_id": project_id}
        )

        # Get all matching assignments
        assignments = result.mappings().all()

    # Return the project progress
    return {
        "project_id": project_id,
        "project_name": project[0],
        "total_assignments": len(assignments),
        "assignments": [
            dict(assignment) for assignment in assignments
        ]
    }
