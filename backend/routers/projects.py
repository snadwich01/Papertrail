from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional
from sqlalchemy import text

from database import engine
from services.auth import get_current_user


# Create a router for collaborative research projects
router = APIRouter(
    prefix="/projects",
    tags=["Collaborative Projects"]
)


# Define the information needed to create a project
class ProjectCreate(BaseModel):
    project_name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None


# Define the information needed to add a member
class MemberAdd(BaseModel):
    email: str = Field(..., min_length=5, max_length=100)


# Define the information needed to add a paper
class ProjectPaperAdd(BaseModel):
    paper_id: int


# Find a project and return its information
def get_project(connection, project_id: int):

    project = connection.execute(
        text("""
            SELECT project_id, owner_user_id, project_name, description, created_at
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

    return project


# Check whether the logged-in user belongs to the project
def check_project_access(connection, project, user_id: int):

    # The project owner can always access their project
    if project.owner_user_id == user_id:
        return

    # Check whether the user is a project member
    membership = connection.execute(
        text("""
            SELECT user_id
            FROM project_membership
            WHERE project_id = :project_id
            AND user_id = :user_id
        """),
        {
            "project_id": project.project_id,
            "user_id": user_id
        }
    ).fetchone()

    if not membership:
        raise HTTPException(
            status_code=403,
            detail="You are not a member of this project."
        )


# Check whether the logged-in user owns the project
def check_project_owner(project, user_id: int):

    if project.owner_user_id != user_id:
        raise HTTPException(
            status_code=403,
            detail="Only the project owner can perform this action."
        )


# =========================================
# CREATE A RESEARCH PROJECT
# =========================================

@router.post("/")
def create_project(
    project: ProjectCreate,
    user_id: int = Depends(get_current_user)
):

    project_name = project.project_name.strip()

    if not project_name:
        raise HTTPException(
            status_code=400,
            detail="Project name cannot be empty."
        )

    with engine.begin() as connection:

        project_id = connection.execute(
            text("""
                SELECT COALESCE(MAX(project_id), 0) + 1
                FROM project
            """)
        ).fetchone()[0]

        connection.execute(
            text("""
                INSERT INTO project
                (project_id, owner_user_id, project_name, description)
                VALUES
                (:project_id, :owner_user_id, :project_name, :description)
            """),
            {
                "project_id": project_id,
                "owner_user_id": user_id,
                "project_name": project_name,
                "description": project.description.strip() if project.description else None
            }
        )

        # Automatically add the creator as the project owner and a member
        connection.execute(
            text("""
                INSERT INTO project_membership
                (project_id, user_id, role)
                VALUES
                (:project_id, :user_id, 'owner')
            """),
            {
                "project_id": project_id,
                "user_id": user_id
            }
        )

    return {
        "message": "Project created successfully!",
        "project_id": project_id,
        "project_name": project_name,
        "owner_user_id": user_id,
        "role": "owner"
    }


# =========================================
# VIEW ALL PROJECTS OF THE LOGGED-IN USER
# =========================================

@router.get("/")
def get_my_projects(
    user_id: int = Depends(get_current_user)
):

    with engine.connect() as connection:

        result = connection.execute(
            text("""
                SELECT DISTINCT
                    project.project_id,
                    project.project_name,
                    project.description,
                    project.owner_user_id,
                    owner.full_name AS owner_name,
                    project.created_at,
                    project_membership.role AS your_role

                FROM project

                JOIN `user` AS owner
                ON project.owner_user_id = owner.user_id

                JOIN project_membership
                ON project.project_id = project_membership.project_id

                WHERE project_membership.user_id = :user_id

                ORDER BY project.created_at DESC
            """),
            {"user_id": user_id}
        )

        projects = result.mappings().all()

    return {
        "total_projects": len(projects),
        "projects": [dict(project) for project in projects]
    }


# =========================================
# VIEW ONE PROJECT
# =========================================

@router.get("/{project_id}")
def get_project_details(
    project_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.connect() as connection:

        project = get_project(connection, project_id)
        check_project_access(connection, project, user_id)

        owner = connection.execute(
            text("""
                SELECT full_name
                FROM `user`
                WHERE user_id = :owner_user_id
            """),
            {"owner_user_id": project.owner_user_id}
        ).fetchone()

        membership = connection.execute(
            text("""
                SELECT role
                FROM project_membership
                WHERE project_id = :project_id
                AND user_id = :user_id
            """),
            {
                "project_id": project_id,
                "user_id": user_id
            }
        ).fetchone()

    your_role = "owner" if project.owner_user_id == user_id else membership[0]

    return {
        "project_id": project.project_id,
        "project_name": project.project_name,
        "description": project.description,
        "owner_user_id": project.owner_user_id,
        "owner_name": owner[0] if owner else None,
        "created_at": project.created_at,
        "your_role": your_role
    }


# =========================================
# ADD A REGISTERED USER TO A PROJECT
# =========================================

@router.post("/{project_id}/members")
def add_project_member(
    project_id: int,
    member: MemberAdd,
    user_id: int = Depends(get_current_user)
):

    email = member.email.strip().lower()

    if "@" not in email:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )

    with engine.begin() as connection:

        project = get_project(connection, project_id)
        check_project_owner(project, user_id)

        new_member = connection.execute(
            text("""
                SELECT user_id, full_name
                FROM `user`
                WHERE email = :email
            """),
            {"email": email}
        ).fetchone()

        if not new_member:
            raise HTTPException(
                status_code=404,
                detail="No registered user was found with this email."
            )

        existing_member = connection.execute(
            text("""
                SELECT user_id
                FROM project_membership
                WHERE project_id = :project_id
                AND user_id = :user_id
            """),
            {
                "project_id": project_id,
                "user_id": new_member.user_id
            }
        ).fetchone()

        if existing_member:
            raise HTTPException(
                status_code=409,
                detail="This user is already a member of the project."
            )

        connection.execute(
            text("""
                INSERT INTO project_membership
                (project_id, user_id, role)
                VALUES
                (:project_id, :user_id, 'member')
            """),
            {
                "project_id": project_id,
                "user_id": new_member.user_id
            }
        )

    return {
        "message": "Member added successfully!",
        "project_id": project_id,
        "user_id": new_member.user_id,
        "full_name": new_member.full_name,
        "role": "member"
    }


# =========================================
# VIEW ALL MEMBERS OF A PROJECT
# =========================================

@router.get("/{project_id}/members")
def get_project_members(
    project_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.connect() as connection:

        project = get_project(connection, project_id)
        check_project_access(connection, project, user_id)

        result = connection.execute(
            text("""
                SELECT
                    `user`.user_id,
                    `user`.full_name,
                    `user`.profile_picture,
                    project_membership.role,
                    project_membership.joined_at

                FROM project_membership

                JOIN `user`
                ON project_membership.user_id = `user`.user_id

                WHERE project_membership.project_id = :project_id

                ORDER BY project_membership.joined_at ASC
            """),
            {"project_id": project_id}
        )

        members = result.mappings().all()

    return {
        "project_id": project_id,
        "total_members": len(members),
        "members": [dict(member) for member in members]
    }


# =========================================
# REMOVE A MEMBER FROM A PROJECT
# =========================================

@router.delete("/{project_id}/members/{member_user_id}")
def remove_project_member(
    project_id: int,
    member_user_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.begin() as connection:

        project = get_project(connection, project_id)
        check_project_owner(project, user_id)

        # The owner is automatically a member and cannot remove themselves here.
        if member_user_id == project.owner_user_id:
            raise HTTPException(
                status_code=400,
                detail="The project owner cannot be removed from their own project."
            )

        existing_member = connection.execute(
            text("""
                SELECT user_id
                FROM project_membership
                WHERE project_id = :project_id
                AND user_id = :member_user_id
            """),
            {
                "project_id": project_id,
                "member_user_id": member_user_id
            }
        ).fetchone()

        if not existing_member:
            raise HTTPException(
                status_code=404,
                detail="This user is not a member of the project."
            )

        # Remove this member's assignments in this project before removing membership.
        # The academic papers, personal notes, and comments are not deleted.
        deleted_assignments = connection.execute(
            text("""
                DELETE FROM paper_task_allocation
                WHERE project_id = :project_id
                AND assigned_to = :member_user_id
            """),
            {
                "project_id": project_id,
                "member_user_id": member_user_id
            }
        )

        connection.execute(
            text("""
                DELETE FROM project_membership
                WHERE project_id = :project_id
                AND user_id = :member_user_id
            """),
            {
                "project_id": project_id,
                "member_user_id": member_user_id
            }
        )

    return {
        "message": "Project member removed successfully!",
        "project_id": project_id,
        "user_id": member_user_id,
        "deleted_assignments": deleted_assignments.rowcount
    }


# =========================================
# ADD AN ACADEMIC PAPER TO A PROJECT
# =========================================

@router.post("/{project_id}/papers")
def add_paper_to_project(
    project_id: int,
    paper: ProjectPaperAdd,
    user_id: int = Depends(get_current_user)
):

    with engine.begin() as connection:

        project = get_project(connection, project_id)
        check_project_owner(project, user_id)

        existing_paper = connection.execute(
            text("""
                SELECT paper_id
                FROM academic_paper
                WHERE paper_id = :paper_id
            """),
            {"paper_id": paper.paper_id}
        ).fetchone()

        if not existing_paper:
            raise HTTPException(
                status_code=404,
                detail="Academic paper not found."
            )

        project_paper = connection.execute(
            text("""
                SELECT paper_id
                FROM project_paper
                WHERE project_id = :project_id
                AND paper_id = :paper_id
            """),
            {
                "project_id": project_id,
                "paper_id": paper.paper_id
            }
        ).fetchone()

        if project_paper:
            raise HTTPException(
                status_code=409,
                detail="This paper is already in the project."
            )

        connection.execute(
            text("""
                INSERT INTO project_paper
                (project_id, paper_id)
                VALUES
                (:project_id, :paper_id)
            """),
            {
                "project_id": project_id,
                "paper_id": paper.paper_id
            }
        )

    return {
        "message": "Paper added to project successfully!",
        "project_id": project_id,
        "paper_id": paper.paper_id
    }


# =========================================
# VIEW ALL PAPERS IN A PROJECT
# =========================================

@router.get("/{project_id}/papers")
def get_project_papers(
    project_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.connect() as connection:

        project = get_project(connection, project_id)
        check_project_access(connection, project, user_id)

        result = connection.execute(
            text("""
                SELECT
                    academic_paper.paper_id,
                    academic_paper.title,
                    academic_paper.publication_year,
                    academic_paper.doi,
                    academic_paper.publication_type,
                    academic_paper.original_link,
                    project_paper.added_at

                FROM project_paper

                JOIN academic_paper
                ON project_paper.paper_id = academic_paper.paper_id

                WHERE project_paper.project_id = :project_id

                ORDER BY project_paper.added_at DESC
            """),
            {"project_id": project_id}
        )

        papers = result.mappings().all()

    return {
        "project_id": project_id,
        "total_papers": len(papers),
        "papers": [dict(paper) for paper in papers]
    }


# =========================================
# REMOVE A PAPER FROM A PROJECT
# =========================================

@router.delete("/{project_id}/papers/{paper_id}")
def remove_paper_from_project(
    project_id: int,
    paper_id: int,
    user_id: int = Depends(get_current_user)
):

    with engine.begin() as connection:

        project = get_project(connection, project_id)
        check_project_owner(project, user_id)

        project_paper = connection.execute(
            text("""
                SELECT paper_id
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
                detail="This paper is not in the project."
            )

        deleted_assignments = connection.execute(
            text("""
                DELETE FROM paper_task_allocation
                WHERE project_id = :project_id
                AND paper_id = :paper_id
            """),
            {
                "project_id": project_id,
                "paper_id": paper_id
            }
        )

        connection.execute(
            text("""
                DELETE FROM project_paper
                WHERE project_id = :project_id
                AND paper_id = :paper_id
            """),
            {
                "project_id": project_id,
                "paper_id": paper_id
            }
        )

    return {
        "message": "Paper removed from project successfully!",
        "project_id": project_id,
        "paper_id": paper_id,
        "deleted_assignments": deleted_assignments.rowcount
    }
