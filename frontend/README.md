# PaperTrail frontend

PaperTrail helps a research group find papers, save references, take private notes and divide up reviews. The website uses plain HTML, CSS and JavaScript with the existing FastAPI service. No build step is required.

## Install v3

If you already use the v2 review circle and numbered search results, choose `PaperTrail-v3-Update.zip`. If you still use `Papertrail-main(8).zip` or the first UI update, choose `PaperTrail-v3-Full.zip` and use the folders inside `Papertrail-main`.

1. Back up the current project and stop the API. Extract the ZIP separately. Copy its `frontend`, `backend` and `UI-CHANGES.md` into the existing folder that contains `database`. Merge folders and replace matching files. If you have local edits, compare those files with the list in `../UI-CHANGES.md` first.
2. Keep your existing database, `.env` and `.venv`. No new dependencies or database migrations are required. Start MySQL in XAMPP.
3. In Windows Command Prompt, run these commands from the existing project root. This assumes the virtual environment is in `backend`.

   ```bat
   cd backend
   .venv\Scripts\activate.bat
   uvicorn main:app --reload
   ```

4. Check the [database connection](http://127.0.0.1:8000/test-db). On the [API docs](http://127.0.0.1:8000/docs), `GET /papers/search` should have an `offset` parameter.
5. In VS Code, open `frontend/index.html` with **Live Server** on port `5500` and press **Ctrl + F5**. The homepage sample works before sign-in. The full workspace requires the API.

For a new computer, the normal backend and database setup still applies. Use `PaperTrail-v3-Full.zip` for all source files, the dependency list and SQL schema. Each installation uses its own private settings. Only initialise the schema on a new, empty database.

## Scrolling homepage

The original book opens the tour. Scroll through the library, notebook and group discussion. The picture on each spread stays in place until the next picture covers it. Text and links scroll normally. Visitors can try the matching feature in a fictional sample. Signed-in readers can jump into their own workspace.

The tour uses plain HTML and CSS in `index.html` and `assets/css/home.css`. It needs no animation library, scroll listener or build step. Reduced-motion mode disables the sticky picture effect.

To change the three pictures, replace `discovery.webp`, `notebook.webp` and `teamwork.webp` in `assets/art`. For JPG or PNG files, change the matching filenames in `index.html` too. Update the alt text and the width and height to describe the new file. The layout crops the edges on some screens, so keep the subject near the middle.

## How to use the workspace

| Area | What you can do |
| --- | --- |
| Overview | Click a status to filter the queue. Change a review status in the row. The circle returns to unfinished reviews. Switch between projects and private topics. |
| Discover papers | Press `/` outside an input field to focus search. Search Crossref or the PaperTrail catalogue. Open **Filters** for author, years and publication type. Personal topic filters are available in the catalogue. Select a letter or a number below the results to change pages. |
| Author history | Browse authors from bookmarked publications and search by author name. |
| Bookmarks | Use **Note**, **Cite** or **Add to…** directly on a saved paper. Choose a private topic or a project you own. |
| Research topics | Group catalogue papers under private topics. Bookmark a new publication first to add it to the catalogue. |
| Personal notes | Select a saved or assigned paper. Bookmark an assigned paper before creating a new note. |
| Projects | Filter your list or choose **New project**. Each project has tabs for papers, members and progress. Owners can manage papers, members and assignments. |
| Assignments | Filter reviews by status. Changes to a review status save automatically. **View all** opens the same status filter as the review queue. |
| Project comments | Choose a project and a paper, or open the discussion from that paper in the project. |

On desktop, the button beside the breadcrumb collapses the sidebar. On a phone, use the bottom bar for Overview, Discover, Saved and Projects. **More** opens the full menu. **Escape** closes the drawer, the **New** menu or an open creation dialog. Select your profile picture to change it.

Signed-in workspace pages use API data. The earlier testing guide in `docs` may show the previous navigation and labels.

## Where to edit the interface

| File | Purpose |
| --- | --- |
| `assets/js/feature-page.js` | Shared sidebar, top bar, search shortcut, creation dialogs and account check |
| `assets/js/dashboard.js` | Overview counts, review progress and direct links to saved papers and assignments |
| `assets/css/papertrail.css` | Shared typography, colours, controls and account pages |
| `assets/css/home.css` and `assets/js/home.js` | Illustrated homepage and the five sample tools |
| `assets/js/discover-papers.js` | Search state, page links and history |
| `assets/js/paper-actions.js` | Shared actions for saved papers |
| `assets/css/dashboard.css` | Workspace layout, navigation and overview |
| `assets/css/feature-pages.css` | Search, results, lists, forms, project and topic details |
| `assets/js/config.js` and `assets/js/api.js` | Original backend selection and request helper |

The palette uses forest green `#455B4B`, sage `#8B9B83`, terracotta `#B96F54`, sand `#E7D6C5` and cream `#F8F3EA`. Filled buttons use the darker terracotta `#9F5942` for contrast. Lora is used for headings and Geist for body text and controls.

The browser loads Tabler CSS and the Latin font files from `assets/vendor` and `assets/fonts`. The licences are in those folders. The application still needs the backend for accounts and saved data, and the backend needs internet access for external research services.

## Hosting

Deploy all three updated backend files along with the frontend. The original configuration directs `localhost` and `127.0.0.1` to the local API on port `8000`. Other hostnames use the existing Render API. Local port `5500` is allowed in `backend/main.py`. The production origin list still comes from `FRONTEND_ORIGINS`. No new settings are required. See `../UI-CHANGES.md` for the optional Crossref project contact and caching details.
