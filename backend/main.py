
from fastapi import FastAPI
from database import test_connection
from routers.users import router as users_router
from routers.notes import router as notes_router
from routers.assignments import router as assignments_router
# Import the academic paper router
from routers.papers import router as papers_router


# Create the FastAPI application
app = FastAPI(title="PaperTrail API")
app.include_router(users_router)

app.include_router(notes_router)
# Connect the academic paper router to our application
app.include_router(papers_router)
app.include_router(assignments_router)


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
