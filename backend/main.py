
from fastapi import FastAPI
from database import test_connection

# Import all feature routers
from routers.users import router as users_router
from routers.papers import router as papers_router
from routers.notes import router as notes_router
from routers.assignments import router as assignments_router
from routers.projects import router as projects_router
from routers.research_topics import router as research_topics_router
from routers.project_comments import router as project_comments_router


# Create the FastAPI application
app = FastAPI(title="PaperTrail API")


# Connect all routers to our application
app.include_router(users_router)
app.include_router(papers_router)
app.include_router(notes_router)
app.include_router(assignments_router)
app.include_router(projects_router)
app.include_router(research_topics_router)
app.include_router(project_comments_router)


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
        return {
            "message": "Database connection failed!"
        }
