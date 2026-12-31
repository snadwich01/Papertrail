# PaperTrail frontend

PaperTrail helps a research group find papers, save references, take private notes and divide up reviews. The website uses plain HTML, CSS and JavaScript with the existing FastAPI service. No build step is required.

## Install v4

Extract `PaperTrail-v4-Update.zip` separately. Back up your existing v3.1 project, then merge the included `frontend` folder and both root files into it. Compare any local edits first. The update uses your existing backend, `.env`, `.venv` and database. There are no new dependencies or migrations. Use `PaperTrail-v4-Full.zip` for a separate installation.

- Already serving the site? Press **Ctrl+F5** in the browser and look for **Compact** and **Cards** above the results in Discover papers.
- Starting from Windows? Start MySQL in XAMPP and run `Start-PaperTrail.cmd` in the project root. The launcher expects the existing environment in `backend/.venv` or `.venv`. Open [Discover papers](http://127.0.0.1:5500/discover-papers.html) after the two servers start.
- See [START_HERE.txt](START_HERE.txt) for CMD commands and first-time setup. The [walkthrough and change list](../UI-CHANGES.md) gives sample actions and expected results.

## Scrolling homepage

The original book opens the tour. Scroll through the library, notebook and group discussion. The picture on each spread stays in place until the next picture covers it. Text and links scroll normally. Visitors can try the matching feature in a fictional sample. Signed-in readers can jump into their own workspace.

Follow the ribbon to bookmark a sample paper, add a note, see an APA reference and complete a review. These examples do not change the signed-in workspace.

The tour uses plain HTML and CSS in `index.html` and `assets/css/home.css`. It needs no animation library, scroll listener or build step. Reduced-motion mode disables the sticky picture effect.

To change the three pictures, replace `discovery.webp`, `notebook.webp` and `teamwork.webp` in `assets/art`. For JPG or PNG files, change the matching filenames in `index.html` too. Update the alt text and the width and height to describe the new file. The layout crops the edges on some screens, so keep the subject near the middle.

## How to use the workspace

| Area | What you can do |
| --- | --- |
| Overview | Choose a project to filter both My review progress and the queue. Continue reopens work from this tab. Click a status to filter the queue. Change a review status in the row. The circle returns to unfinished reviews. Switch between projects and private topics. |
| Discover papers | Press `/` outside an input field to focus search. Switch between Compact and Cards, or open a paper title for details, notes and actions. Recent searches keeps the last five searches in this tab. Search Crossref or the PaperTrail catalogue. Open **Filters** for author, years and publication type. Personal topic filters are available in the catalogue. Select a letter or a number below the results to change pages. |
| Author history | Browse authors from bookmarked publications and search by author name. |
| Bookmarks | Tick multiple rows and use **Add selected** to organise a batch. Removal offers Undo for ten seconds. Use **Note**, **Cite** or **Add to…** directly on a saved paper. Choose a private topic or a project you own. |
| Research topics | Group catalogue papers under private topics. Bookmark a new publication first to add it to the catalogue. |
| Personal notes | Find a paper by title, DOI or project. An edit saves after a one-second pause or with Ctrl+Enter. Bookmark an assigned paper before creating a new note. |
| Projects | See team members and team progress. Filter your list or choose **New project**. Each project has tabs for papers, members and progress. Owners can manage papers, members and assignments. |
| Assignments | Filter reviews by project and status. Changes to a review status save automatically. **View all** opens the same status filter as the review queue. |
| Project comments | Choose a project and a paper, or open the discussion from that paper in the project. |

The moon button switches to a dark palette. On desktop, the button beside the breadcrumb collapses the sidebar. On a phone, use the bottom bar for Overview, Discover, Saved and Projects. **More** opens the full menu. **Escape** closes the drawer, the **New** menu or an open creation dialog. Select your profile picture to change it.

Signed-in workspace pages use API data. The earlier testing guide in `docs` may show the previous navigation and labels.

## Where to edit the interface

| File | Purpose |
| --- | --- |
| `assets/js/preferences.js` | Theme switch and appearance storage |
| `assets/js/note-editor.js` | Private note loading, autosave and error handling |
| `assets/css/workspace.css` | Compact results, paper panel, project and review controls, homepage ribbon and dark theme |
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

The v4 frontend works with the v3.1 backend. The original configuration directs `localhost` and `127.0.0.1` to the local API on port `8000`. Other hostnames use the existing Render API. Local port `5500` is allowed in `backend/main.py`. The production origin list still comes from `FRONTEND_ORIGINS`. No new settings are required. See `../UI-CHANGES.md` for the optional Crossref project contact and caching details.
