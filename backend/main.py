import os
from fastapi import HTTPException
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import test_connection

# Import all feature routers
from routers.users import router as users_router
from routers.papers import router as papers_router
from routers.notes import router as notes_router
from routers.assignments import router as assignments_router
from routers.projects import router as projects_router
from routers.research_topics import router as research_topics_router
from routers.project_comments import router as project_comments_router
from routers.authors import router as authors_router
from routers.citations import router as citations_router
from routers.progress import router as progress_router


# Create the FastAPI application
app = FastAPI(title="PaperTrail API")


# Allow the local frontend (VS Code Live Server) to communicate with FastAPI.
# If Live Server uses another port, add that exact origin to this list.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ] + [origin.strip().rstrip("/") for origin in os.getenv("FRONTEND_ORIGINS", "").split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Connect all routers to our application
app.include_router(users_router)
app.include_router(papers_router)
app.include_router(notes_router)
app.include_router(assignments_router)
app.include_router(projects_router)
app.include_router(research_topics_router)
app.include_router(project_comments_router)
app.include_router(authors_router)
app.include_router(citations_router)
app.include_router(progress_router)


# Homepage endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to PaperTrail!"
    }


# Test database connection
@app.get("/test-db")
def test_database():
    try:
        version = test_connection()

        return {
            "message": "Database connection successful!",
            "database_version": version
        }

    except Exception:
        raise HTTPException(status_code=503, detail="Database connection failed!")
