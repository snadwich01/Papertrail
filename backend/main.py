
from fastapi import FastAPI
from database import test_connection

app = FastAPI(title="PaperTrail API")

@app.get("/")
def home():
    return {
        "message": "Welcome to PaperTrail!"
    }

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
