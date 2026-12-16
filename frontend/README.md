# PaperTrail — Stage 1 frontend

This is the first public-facing website package for PaperTrail. It uses **Tabler Core** as the UI foundation, with custom HTML, CSS and JavaScript for the agreed Sage & Editorial design.

## Design decisions

- UI framework: Tabler Core (`@tabler/core`), loaded from jsDelivr CDN
- Styling: custom PaperTrail CSS on top of Tabler
- Colour direction: Terracotta & Sage — forest sage `#455B4B`, soft sage `#8B9B83`, terracotta `#B96F54`, warm sand `#E7D6C5` and warm cream `#F8F3EA`
- Typography: Lora for headings + Geist for body text and interface elements
- Layout: balanced, responsive and research-focused
- First theme: light mode
- Fonts are loaded from Google Fonts; an internet connection is needed to download them.
- Code: plain HTML, CSS and JavaScript — no React, Vue, Node.js or build step

## Approved visual identity

- Headings: Lora
- Body and interface: Geist
- Main palette: `#455B4B` forest sage, `#8B9B83` sage, `#B96F54` terracotta, `#E7D6C5` warm sand, `#F8F3EA` warm cream
- Primary action buttons use terracotta; navigation and supporting elements use sage/forest green.

## What's included

- `index.html` — public homepage
- `login.html` — login page connected to `POST /users/login`
- `register.html` — registration page connected to `POST /users/register`
- `dashboard.html` — private post-login landing page; verifies the token through `GET /users/me`
- `assets/css/papertrail.css` — all PaperTrail colours, layout and responsive styling
- `assets/js/config.js` — FastAPI server address
- `assets/js/api.js` — shared API request helper
- `assets/js/home.js` — mobile navigation and footer year
- `assets/js/auth.js` — login and API/database status check
- `assets/js/register.js` — registration
- `assets/js/dashboard.js` — authenticated user check and logout

## Install the frontend

1. In your main PaperTrail folder, rename the old `frontend` folder to `frontend_backup` (this keeps your previous working version safe).
2. Extract this ZIP into the main PaperTrail folder. It will create a new `frontend` folder.
3. Do not replace or delete `backend`, `database`, `.venv`, `.env` or any other project folder.
4. Open the new `frontend` folder in VS Code.

## Run the backend

1. Start MySQL in XAMPP.
2. Open the main PaperTrail project folder in VS Code.
3. Open Terminal.
4. Activate the virtual environment if it is stored in the project root:

   `.\.venv\Scripts\Activate.ps1`

5. Move into the backend folder:

   `cd backend`

6. Start FastAPI:

   `uvicorn main:app --reload`

7. Confirm Swagger opens at `http://127.0.0.1:8000/docs`.

## Run the frontend

1. Install the VS Code extension **Live Server** by Ritwick Dey if it is not installed.
2. In VS Code, open `frontend/index.html`.
3. Right-click inside the file and choose **Open with Live Server**.
4. The public homepage should open in your browser, usually at `http://127.0.0.1:5500/frontend/index.html`.

## CORS requirement

The browser frontend and FastAPI API run at different local origins. FastAPI must allow the Live Server origin. The `backend/main.py` file should already include this middleware from the earlier backend CORS update:

```python
from fastapi.middleware.cors import CORSMiddleware
```

and immediately after creating the app:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)
```

If Live Server uses a different port, add its exact origin to `allow_origins`.

## Test in this order

1. Visit the public homepage. Check the navigation, feature links, page sections and footer.
2. Click **Sign in**. Confirm `login.html` opens.
3. Check that the login page status says the API and database are connected.
4. Sign in with an existing PaperTrail account.
5. Confirm you reach `dashboard.html` and see the correct full name and email.
6. Click **Sign out**. Confirm you return to the public homepage.
7. Click **Get started** or **Create an account** and test registration with a new email address.

Previous test account example:
- Email: `owner@example.com`
- Password: `1234567890`

Use this only if that account and password still exist in your current database.

## Important notes

- This package changes only the `frontend/` folder. It does not replace backend code or change the database.
- The current dashboard is an authenticated landing page, not the completed feature dashboard. We will connect the real papers, notes, projects, assignments and topics in later stages.
- Tabler Core is loaded from the CDN, so an internet connection is needed to load the framework files.
- The frontend stores the JWT token in browser `localStorage` for this beginner project. Do not use a shared/public computer for real sensitive accounts, and never commit tokens or passwords to GitHub.
- Do not upload `.env` files or private credentials to GitHub.

## Official Tabler references

- https://github.com/tabler/tabler
- https://docs.tabler.io/
- https://preview.tabler.io/
