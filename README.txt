# PaperTrail backend CORS update

This package contains one backend file to allow the new browser frontend to call the existing FastAPI backend.

## What is included

- `backend/main.py` — a complete replacement for the current `backend/main.py` from the PaperTrail repository snapshot.

It preserves the existing router imports, router registrations, homepage and database test endpoint. It adds only FastAPI CORS middleware.

## How to install it

1. Stop the running FastAPI server by clicking its terminal and pressing `CTRL + C`.
2. In your main PaperTrail project folder, make a backup copy of the existing `backend/main.py` (for example, `main_backup.py`).
3. Extract this ZIP into the main PaperTrail project folder, keeping the folder structure.
4. When Windows asks whether to replace `backend/main.py`, choose **Replace**.
5. Start FastAPI again from the `backend` folder:

   `uvicorn main:app --reload`

## Why this change is needed

The frontend is opened in a browser through VS Code Live Server (normally `http://127.0.0.1:5500`). The browser treats that as a different origin from the API at `http://127.0.0.1:8000`. FastAPI must explicitly allow the frontend origin. This is called CORS.

The updated file allows these two local development origins:

- `http://127.0.0.1:5500`
- `http://localhost:5500`

If Live Server opens on a different port, add that exact origin to the `allow_origins` list in `backend/main.py`.

## No other backend changes are required for this frontend starter

- No new Python package is needed; `CORSMiddleware` is included with FastAPI.
- No database schema changes are needed.
- No router or endpoint files are changed.
- Your existing authentication and JWT logic remain unchanged.
