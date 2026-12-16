# PaperTrail — Stage 2 dashboard layout

This package preserves the public homepage, login and registration pages, and updates the authenticated dashboard layout. It uses **Tabler Core** as the UI foundation, with custom HTML, CSS and JavaScript for the agreed Sage & Editorial design.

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
- `dashboard.html` — private research dashboard layout; verifies the token through `GET /users/me`
- `assets/css/dashboard.css` — dashboard-only layout, sidebar, statistic cards, progress ring and responsive styling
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


## Stage 2 — Dashboard layout (Part A)

The dashboard now has:
- A forest-sage sidebar with navigation labels for the planned PaperTrail features.
- A top navigation bar with the current account and sign-out control.
- A personalised welcome heading using the signed-in user's name.
- Four statistic cards, currently showing placeholders rather than invented counts.
- An empty circular review-progress indicator.
- Empty-state panels for saved papers, projects and research topics.
- A mobile sidebar that opens and closes with the menu button.

**This stage is a layout stage.** The statistic cards, progress ring, recent papers, projects and topics are not connected to their data yet. We will connect them to the existing FastAPI endpoints in Stage 2, Part B.

The backend and database are not changed by this package.

## Install the Stage 2 dashboard

1. Keep a backup of your current `frontend` folder.
2. Extract this ZIP into the main PaperTrail project folder. It contains only the `frontend/` folder.
3. Allow the new dashboard files to replace the old frontend files when prompted.
4. Do not replace `backend/`, `database/`, `.env` or `.venv/`.
5. Start XAMPP MySQL and FastAPI as usual.
6. Open `frontend/index.html` with Live Server, sign in, and check the dashboard.

## Stage 2 dashboard checks

1. Sign in with an existing PaperTrail account.
2. Confirm the dashboard greeting shows the account's first name.
3. Confirm the full name and email appear in the sidebar.
4. Confirm the sidebar shows Overview as the active page and future sections as Coming Soon.
5. Confirm the statistics show dashes, not made-up numbers.
6. Confirm the review-progress ring is empty and explains that real data will be connected next.
7. Resize the browser to a narrow/mobile width and test the sidebar menu and close controls.
8. Click Sign out and confirm the public homepage opens.
9. Try opening `dashboard.html` in a signed-out browser; it should redirect to `login.html`.

## Design direction

- Headings: Lora
- Body and interface: Geist
- Palette: Terracotta & Sage
- UI foundation: Tabler Core
- Theme: light mode
- Code: HTML, CSS and vanilla JavaScript


## Stage 2 — Part B: Connected dashboard

The dashboard now reads real information from the existing authenticated FastAPI endpoints:

- `GET /users/me` — verifies the current account and displays its name and email.
- `GET /papers/bookmarks` — loads the signed-in user's bookmarks and the most recently saved papers.
- `GET /projects/` — loads projects where the signed-in user is a member.
- `GET /assignments/my` — loads the signed-in user's assigned papers and review statuses.
- `GET /research-topics/` — loads the shared research-topic catalogue.

The review ring calculates completed assignments divided by all assignments for the current user. The ring also shows the proportions that are in progress and not started.

The backend bookmark query now includes `bookmarks.saved_at` and sorts by newest first. This is the only backend file changed in this update: `backend/routers/papers.py`.

Research topics are global/shared in the current database design, not private to one user. Personal notes remain private and are not included in the dashboard summary.

The dashboard is read-only at this stage. It displays data but does not yet provide the full feature pages for editing notes, managing projects, changing assignment statuses or managing topics.


## Stage 3 — Academic Paper Discovery

The frontend now includes:
- `discover-papers.html` — search Crossref for academic publications.
- `saved-papers.html` — view, filter and remove the current user's bookmarks.
- `assets/js/feature-page.js` — shared account check, mobile navigation and sign-out for feature pages.
- `assets/js/discover-papers.js` — searches Crossref and saves a paper before bookmarking it for the current user.
- `assets/js/saved-papers.js` — loads the current user's bookmarks and removes only that user's bookmark.
- `assets/css/feature-pages.css` — styling for both new pages.
- `assets/js/api.js` — supports POST requests with no body and DELETE requests.

The existing backend already provides:
- `GET /papers/search` — searches Crossref through `services/crossref.py`.
- `POST /papers/save` — stores the academic paper in the shared `academic_paper` catalogue.
- `POST /papers/{paper_id}/bookmark` — adds a personal bookmark for the logged-in user.
- `GET /papers/bookmarks` — lists the logged-in user's bookmarks.
- `DELETE /papers/{paper_id}/bookmark` — removes only the logged-in user's bookmark.

The only backend change in this stage is that `GET /papers/bookmarks` also returns `publication_type` and `original_link` so the Saved Papers page can display those details and link to the publisher.

No database schema change or new Python package is required.


## Stage 7 — Personal Notes and Assignments

Frontend-only update. Existing notes and assignments routers are used unchanged. Personal Notes accepts saved or assigned papers; an assigned paper must be bookmarked before creating a note. The Assignments page shows the current user’s review queue, and owners can assign project papers and refresh team progress. No database changes.
