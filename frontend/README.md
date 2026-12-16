# PaperTrail frontend starter

This is the first frontend package for PaperTrail. It contains a light-mode login and registration experience built on **Tabler Core**, customized with the agreed Sage & Editorial design direction.

## Agreed design choices

- UI foundation: Tabler Core (official `@tabler/core` package, loaded from jsDelivr CDN)
- Style: Sage & Editorial
- Primary colour: forest sage `#476B57`
- Secondary colour: soft sage `#A8B9A5`
- Background: warm beige `#E9E0D0`
- Surface: warm cream `#F8F5ED`
- Density: balanced
- First theme: light mode
- Dark mode: planned for a later stage
- First page: login

## Files

- `index.html` — login page
- `register.html` — account registration page
- `dashboard.html` — simple authenticated landing page after login
- `assets/css/papertrail.css` — PaperTrail colour palette and page styling
- `assets/js/config.js` — FastAPI base URL
- `assets/js/api.js` — shared API request helper
- `assets/js/auth.js` — login and API status check
- `assets/js/register.js` — registration
- `assets/js/dashboard.js` — checks the logged-in user and handles logout
- `docs/PaperTrail_Complete_Feature_Testing_Guide.docx` — the feature-testing document

## Before opening the frontend

### 1. Start the database and backend

1. Start MySQL in XAMPP.
2. Open the PaperTrail project in VS Code.
3. Activate your existing Python virtual environment.
4. Start FastAPI from the `backend` folder:

   `uvicorn main:app --reload`

5. Confirm that `http://127.0.0.1:8000/docs` opens.

### 2. Allow the frontend to call FastAPI (one small backend configuration addition)

Browsers block requests from the frontend's local web address to the API unless FastAPI allows that origin. This requires adding CORS middleware to the existing `backend/main.py`. This does **not** replace any backend routes or database code.

Add this import near the other imports:

```python
from fastapi.middleware.cors import CORSMiddleware
```

Immediately after this existing line:

```python
app = FastAPI(title="PaperTrail API")
```

add:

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

Save `main.py`. Uvicorn should reload automatically. Keep the existing router imports and `app.include_router(...)` lines unchanged.

### 3. Open the frontend with VS Code Live Server

1. In VS Code, open the Extensions panel.
2. Search for **Live Server** by Ritwick Dey and install it if you do not already have it.
3. Open `frontend/index.html`.
4. Right-click inside the file and choose **Open with Live Server**.
5. The browser should open at an address similar to `http://127.0.0.1:5500/frontend/` or `http://127.0.0.1:5500/`.

If Live Server uses a different port, update the allowed origins in `main.py` to match the browser address.

## API connection

The frontend currently connects to:

`http://127.0.0.1:8000`

If your FastAPI server uses a different address or port, edit `assets/js/config.js`.

The login page sends:

`POST /users/login`

with:

```json
{
  "email": "owner@example.com",
  "password": "1234567890"
}
```

Use the actual account credentials you created. The example above is the previous test owner account from the project conversation; if the database was reset or the password changed, use the current credentials.

After a successful login, the JWT access token is stored in the browser's `localStorage`. The dashboard calls `GET /users/me` using that token. Sign out clears the stored token and user details.

Registration sends:

`POST /users/register`

with `full_name`, `email` and `password`.

## Tabler and internet connection

Tabler Core CSS and JavaScript are loaded from the official jsDelivr CDN. An internet connection is required for those Tabler files to load. The PaperTrail custom CSS and JavaScript are stored locally in this frontend folder.

Official Tabler resources:
- https://github.com/tabler/tabler
- https://docs.tabler.io/
- https://preview.tabler.io/

## Important

- This package only adds files inside `frontend/`; it does not overwrite your backend.
- The only backend change needed for browser-based API requests is the small CORS middleware addition above.
- The dashboard is intentionally a simple signed-in landing page for now. We will build the actual research dashboard after confirming login works.
- Do not commit passwords, JWT tokens or `.env` files to GitHub.
