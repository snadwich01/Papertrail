/* Discover papers in Crossref and the PaperTrail catalogue. */
// Check for existing bookmarks once, independently of loading search results.
// The compact response omits titles and metadata. An unavailable list must
// never prevent the user from searching or bookmarking a paper.
const bookmarkIds = new Map();
let bookmarkLookup;
function doiKey(value) {
  return (
    value
      ?.trim()
      .toLowerCase()
      .replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/, "") || ""
  );
}
async function loadBookmarkIds() {
  try {
    const data = await PaperTrailAPI.get("/papers/bookmarks?keys_only=true");
    for (const item of data.papers) {
      bookmarkIds.set("id:" + item.paper_id, item.paper_id);
      if (item.doi) bookmarkIds.set(doiKey(item.doi), item.paper_id);
    }
  } catch {
    // The bookmark endpoint also checks whether a paper is already saved.
  }
}
const paperSearchForm = document.getElementById("paper-search-form");
const paperSearchInput = document.getElementById("paper-search-query");
const paperSearchLimit = document.getElementById("paper-search-limit");
const paperSearchButton = document.getElementById("paper-search-button");
const paperSearchStatus = document.getElementById("paper-search-status");
const paperSearchResults = document.getElementById("paper-search-results");
const paperResultsCount = document.getElementById("paper-results-count");

/* Create text elements safely so publication metadata is never treated as HTML. */
function createPaperText(tagName, className, value) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = value || "";
  return element;
}

/* Show a message below the search form. */
function setPaperSearchStatus(message, type = "") {
  paperSearchStatus.textContent = message;
  paperSearchStatus.className = `pt-search-status ${type}`.trim();
}

/* Only allow normal web links when opening the publisher's original publication page. */
function createSafePublicationLink(url, label) {
  if (!url) {
    return null;
  }

  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return null;
    }

    const link = document.createElement("a");
    link.href = parsedUrl.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    return link;
  } catch {
    return null;
  }
}

/* Turn Crossref's publication type into a readable label. */
function formatPublicationType(value) {
  if (!value) {
    return "Academic publication";
  }

  return value.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/* Build one result card from a paper returned by Crossref. */
function createSearchResultCard(paper) {
  const card = document.createElement("article");
  card.className = "pt-paper-result-card";

  const top = document.createElement("div");
  top.className = "pt-paper-result-top";

  const details = document.createElement("div");
  details.className = "pt-paper-result-details";
  let savedId = null;
  const open = (editing) => paperPanel(paper, () => savedId, savePaper, editing);
  const title = createPaperText("h3", "pt-paper-result-title", "");
  title.append(paperTitle(paper, open));
  details.append(title);

  const authors = Array.isArray(paper.authors) ? paper.authors : [];
  const authorLine = createPaperText("p", "pt-paper-result-authors", "");
  if (!authors.length) authorLine.textContent = "Author information unavailable";
  authors.slice(0, 5).forEach((name, i) => {
    if (i) authorLine.append(", ");
    const link = createPaperText("a", "pt-author-link", name);
    link.href = "authors.html?q=" + encodeURIComponent(name);
    link.title = "Publications by " + name;
    authorLine.append(link);
  });
  if (authors.length > 5) authorLine.append(` and ${authors.length - 5} more`);
  const short = [paper.publication_year, paper.journal].filter(Boolean).join(" · ");
  if (short) authorLine.append(createPaperText("span", "short-meta", short));
  details.append(authorLine);

  const meta = document.createElement("div");
  meta.className = "pt-paper-result-meta";

  if (paper.publication_year) {
    meta.appendChild(createPaperText("span", "", String(paper.publication_year)));
  }

  if (paper.journal) {
    meta.appendChild(createPaperText("span", "", paper.journal));
  }

  const type = createPaperText("span", "pt-paper-type", formatPublicationType(paper.publication_type));
  top.append(details, type);
  card.appendChild(top);
  card.appendChild(meta);

  if (paper.doi) {
    card.appendChild(createPaperText("p", "pt-paper-doi", `DOI: ${paper.doi}`));
  }

  const actions = document.createElement("div");
  actions.className = "pt-paper-result-actions";

  const publicationLink = createSafePublicationLink(paper.original_link, "Read publication");
  if (publicationLink) {
    publicationLink.textContent = "Read";
    actions.append(paperActionIcon(publicationLink, "paper"));
  }

  const saveButton = createPaperText("button", "pt-save-paper-button", "＋ Bookmark paper");
  saveButton.type = "button";
  const key = paper.paper_id
    ? "id:" + paper.paper_id
    : doiKey(paper.doi) || JSON.stringify([paper.title, paper.authors, paper.publication_year]);
  saveButton.setAttribute("aria-label", "Bookmark " + paper.title);
  let saved = false;
  function markSaved(id) {
    if (saved) return;
    saved = true;
    savedId = id;
    saveButton.setAttribute("aria-label", "Bookmarked · " + paper.title);
    actions.insertBefore(savedPaperActions({ ...paper, paper_id: id }, open), saveButton);
    bookmarkIds.set(key, id);
    bookmarkIds.set("id:" + id, id);
    if (paper.doi) bookmarkIds.set(doiKey(paper.doi), id);
    saveButton.textContent = "Bookmarked";
    saveButton.insertAdjacentHTML("afterbegin", PaperTrailUI.icon("saved"));
    saveButton.classList.add("saved");
    saveButton.disabled = true;
  }

  actions.append(saveButton);
  if (bookmarkIds.has(key)) markSaved(bookmarkIds.get(key));
  else {
    saveButton.textContent = "Bookmark";
    saveButton.insertAdjacentHTML("afterbegin", PaperTrailUI.icon("saved"));
    bookmarkLookup.then(() => {
      if (card.isConnected && !saveButton.disabled && bookmarkIds.has(key)) markSaved(bookmarkIds.get(key));
    });
  }

  /* Save the paper record first, then create this user's personal bookmark. */
  saveButton.addEventListener("click", savePaper);
  async function savePaper() {
    if (savedId || saveButton.disabled) return savedId;
    saveButton.disabled = true;
    saveButton.textContent = "Saving…";
    saveButton.insertAdjacentHTML("afterbegin", PaperTrailUI.icon("saved"));
    card.querySelector(".pt-search-status")?.remove();

    try {
      const savedPaper = paper.paper_id
        ? { paper_id: paper.paper_id }
        : await PaperTrailAPI.post("/papers/save", {
            title: paper.title || "Untitled publication",
            authors: authors,
            publication_year: paper.publication_year || null,
            doi: paper.doi || null,
            publication_type: paper.publication_type || null,
            original_link: paper.original_link || null
          });

      if (!savedPaper.paper_id) {
        throw new Error("PaperTrail did not return a paper ID. Please try again.");
      }

      const bookmark = await PaperTrailAPI.post(`/papers/${savedPaper.paper_id}/bookmark`);

      markSaved(savedPaper.paper_id);
      const message = bookmark.already_bookmarked
        ? "This paper is already in your library."
        : "Paper saved successfully.";
      activity.remember("paper", paper.title, savedId);
      if (!document.querySelector(".quick[open]")) notifyUser(message);
      return savedId;
    } catch (error) {
      saveButton.disabled = false;
      saveButton.textContent = "Bookmark";
      saveButton.insertAdjacentHTML("afterbegin", PaperTrailUI.icon("saved"));
      if (card.isConnected) {
        const problem = createPaperText("p", "pt-search-status error", error.message);
        problem.setAttribute("role", "alert");
        card.append(problem);
      }
      return null;
    }
  }

  card.appendChild(actions);
  return card;
}

// One "a" in PaperTrail for each visible page. On a phone the window is shorter.
const pagination = document.getElementById("pagination");
const pageLinks = document.getElementById("paper-pages");
const pageMessage = document.getElementById("page-message");
const resultsHeading = document.getElementById("results-heading");
// Keep loading and error messages visible at the new scroll position.

const filterFields = {
  author: "filter-author",
  year_from: "filter-from",
  year_to: "filter-to",
  publication_type: "filter-type",
  topic_id: "filter-topic"
};
let currentSearch = null;
let currentPage = 1;
let totalPages = 0;
let requestNumber = 0;

function pageURL(search, page) {
  const params = new URLSearchParams(search);
  params.set("page", page);
  return location.pathname + "?" + params;
}

function pageControl(number, direction = "") {
  const active = number === currentPage;
  const disabled = number < 1 || number > totalPages;
  const control = document.createElement(disabled || active ? "span" : "a");
  if (!disabled && !active) {
    control.href = pageURL(currentSearch, number);
    control.dataset.page = number;
  }
  if (active) control.setAttribute("aria-current", "page");
  if (disabled) control.setAttribute("aria-disabled", "true");
  if (direction) {
    control.className = "pt-page-step " + direction.toLowerCase();
    control.innerHTML = PaperTrailUI.icon("arrow");
    control.append(createPaperText("span", "", direction));
    if (!disabled) control.rel = direction === "Next" ? "next" : "prev";
  } else {
    control.className = "pt-page-link";
    control.setAttribute("aria-label", "Page " + number);
    const letter = createPaperText("span", "pt-trail-letter", "a");
    letter.setAttribute("aria-hidden", "true");
    control.append(letter, createPaperText("span", "pt-page-number", String(number)));
  }
  return control;
}

function drawPageLinks() {
  if (pagination.hidden) return;
  const width = pageLinks.clientWidth;
  const capacity = width < 350 ? 4 : width < 530 ? 5 : width < 740 ? 7 : 10;
  // Leave enough space for page numbers in unusually large local catalogues.
  const digits = String(Math.min(totalPages, currentPage + capacity - 1)).length;
  const count = Math.min(
    digits > 4 ? Math.max(2, Math.floor((capacity * 4) / digits)) : capacity,
    totalPages
  );
  const first = Math.max(1, Math.min(currentPage - Math.floor((count - 1) / 2), totalPages - count + 1));
  pageLinks.classList.toggle("pt-long-numbers", first + count - 1 >= 100);
  const word = createPaperText("div", "pt-trail-word", "");
  const prefix = createPaperText("span", "pt-trail-letter", "PaperTr");
  const suffix = createPaperText("span", "pt-trail-letter", "il");
  prefix.setAttribute("aria-hidden", "true");
  suffix.setAttribute("aria-hidden", "true");
  word.append(prefix);
  for (let page = first; page < first + count; page++) word.append(pageControl(page));
  word.append(suffix);
  pageLinks.replaceChildren(
    pageControl(currentPage - 1, "Previous"),
    word,
    pageControl(currentPage + 1, "Next")
  );
}

// Rebuild the set of visible links only when the available width changes.
let previousWidth = 0;
new ResizeObserver(([entry]) => {
  if (entry.contentRect.width !== previousWidth) {
    previousWidth = entry.contentRect.width;
    drawPageLinks();
  }
}).observe(pageLinks);

function renderPaperSearchResults(result, offset, limit) {
  const papers = result.papers || [];
  const total = result.total_results ?? papers.length;
  const available = result.available_results ?? total;
  totalPages = Math.ceil(available / limit);
  paperSearchResults.replaceChildren();
  pagination.hidden = available <= 10;
  pageLinks.hidden = totalPages < 2;
  if (!papers.length) {
    paperResultsCount.textContent = "0 results";
    const empty = createPaperText("div", "pt-feature-empty-state", "");
    empty.append(
      createPaperText("span", "pt-feature-empty-icon", "?"),
      createPaperText("h3", "", "No matching papers found."),
      createPaperText("p", "", "Try a broader keyword or a different phrase.")
    );
    paperSearchResults.append(empty);
    return;
  }
  const range = (offset + 1).toLocaleString() + "–" + (offset + papers.length).toLocaleString();
  paperResultsCount.textContent =
    total > papers.length
      ? `${range} of ${total.toLocaleString()} results`
      : `${total} ${total === 1 ? "result" : "results"}`;
  for (const paper of papers) paperSearchResults.append(createSearchResultCard(paper));
  document.getElementById("page-summary").textContent =
    `Page ${currentPage} of ${totalPages.toLocaleString()}`;
  document.getElementById("page-limit-note").hidden = total <= available;
  drawPageLinks();
}

// A submitted search is a snapshot. Paging keeps its source and filters together.
function searchFromForm() {
  const params = new URLSearchParams({
    q: paperSearchInput.value.trim(),
    source: filterSource.value,
    limit: paperSearchLimit.value
  });
  for (const [key, id] of Object.entries(filterFields)) {
    const field = document.getElementById(id);
    if (!field.disabled && field.value.trim()) params.set(key, field.value.trim());
  }
  return params;
}

function restoreForm(params) {
  filterSource.value = params.get("source") === "local" ? "local" : "crossref";
  paperSearchInput.value = (params.get("q") || "").slice(0, 200);
  paperSearchLimit.value = params.get("limit") === "20" ? "20" : "10";
  for (const [key, id] of Object.entries(filterFields)) {
    document.getElementById(id).value = params.get(key) || "";
  }
  updateFilters();
}

function setSearchBusy(busy) {
  loadingRows.hidden = !busy;
  paperSearchButton.disabled = busy;
  paperSearchLimit.disabled = busy;
  paperSearchButton.classList.toggle("loading", busy);
  paperSearchButton.querySelector(".pt-button-label").textContent = busy
    ? "Searching…"
    : document.body.classList.contains("compact")
      ? "Search"
      : "Search papers";
  paperSearchResults.setAttribute("aria-busy", String(busy));
  pageLinks.setAttribute("aria-busy", String(busy));
  if (!busy) {
    paperResultsCount.hidden = false;
    paperSearchResults.style.visibility = "";
  }
}

function scrollToResults() {
  const bar = document.querySelector(".pt-dashboard-topbar");
  const top = window.scrollY + resultsHeading.getBoundingClientRect().top - bar.offsetHeight - 16;
  resultsHeading.focus({ preventScroll: true });
  window.scrollTo({ top, behavior: "instant" });
}

async function loadPage(search, page, historyMode = "push", scroll = false) {
  const local = search.get("source") === "local";
  const limit = Number(search.get("limit"));
  const offset = (page - 1) * limit;
  const params = new URLSearchParams(search);
  params.delete("source");
  params.set("offset", offset);
  const request = ++requestNumber;
  if (!bookmarkLookup) bookmarkLookup = loadBookmarkIds();
  const paging = scroll && !!currentSearch;
  if (paging) setPaperSearchStatus("");
  recent.open = false;
  setSearchBusy(true);
  if (!currentSearch) document.getElementById("search-start").hidden = true;
  pageMessage.textContent = "";
  pageMessage.classList.remove("error");
  if (currentSearch) {
    paperResultsCount.hidden = true;
    paperSearchResults.style.visibility = "hidden";
  }
  if (paging) {
    pageMessage.textContent = `Loading page ${page}…`;
    // Preserve the list height while the new page loads.
    paperResultsCount.hidden = true;
    paperSearchResults.style.visibility = "hidden";
    scrollToResults();
  } else {
    setPaperSearchStatus(local ? "Searching the PaperTrail catalogue…" : "Searching Crossref…");
  }
  try {
    const endpoint = local ? "local-search" : "search";
    const result = await PaperTrailAPI.get(`/papers/${endpoint}?${params}`);
    if (request !== requestNumber) return;
    const available = result.available_results ?? result.total_results ?? result.papers.length;
    const last = Math.max(1, Math.ceil(available / limit));
    // Old links can outlive catalogue changes. Return to the nearest available page.
    if (page > last) return loadPage(search, last, historyMode, scroll);

    currentSearch = search;
    currentPage = page;
    if (paging) restoreForm(search);
    resultsHeading.hidden = false;
    document.getElementById("search-start").hidden = true;
    renderPaperSearchResults(result, offset, limit);
    refreshFilters();
    activity.search(search, page);
    drawRecent();
    if (document.body.classList.contains("compact")) showFilters(false);
    pageMessage.textContent = "";
    setPaperSearchStatus("");
    const url = pageURL(search, page);
    if (historyMode === "push" && url !== location.pathname + location.search)
      history.pushState(null, "", url);
    else history.replaceState(null, "", url);
    if (scroll) {
      requestAnimationFrame(() => {
        if (request === requestNumber) scrollToResults();
      });
    }
  } catch (error) {
    if (request !== requestNumber) return;
    // Keep the previous page and all its controls usable after a failed request.
    if (paging) {
      paperSearchLimit.value = currentSearch.get("limit");
      pageMessage.textContent = `Could not load page ${page}. ${error.message} Try again.`;
      pageMessage.classList.add("error");
    } else {
      setPaperSearchStatus(error.message, "error");
      if (!currentSearch) document.getElementById("search-start").hidden = false;
    }
  } finally {
    if (request === requestNumber) setSearchBusy(false);
  }
}

function startSearch(page = 1, mode = "push", scroll = false) {
  const search = searchFromForm();
  if (
    search.get("source") !== "local" &&
    search.get("q").length < 2 &&
    !["author", "year_from", "year_to", "publication_type"].some((key) => search.has(key))
  ) {
    setPaperSearchStatus("Please enter at least two characters or choose a filter.", "error");
    paperSearchInput.focus();
    return;
  }
  // Clamp a shared or edited URL to the backend's supported range.
  const limit = Number(search.get("limit"));
  const maxPage = search.get("source") === "local" ? Math.floor(2147483647 / limit) + 1 : 10000 / limit;
  loadPage(search, Math.min(page, maxPage), mode, scroll);
}

paperSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  startSearch();
});

pageLinks.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-page]");
  if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  if (!paperSearchButton.disabled) loadPage(currentSearch, Number(link.dataset.page), "push", true);
});

paperSearchLimit.addEventListener("change", () => {
  if (!currentSearch) return;
  const search = new URLSearchParams(currentSearch);
  search.set("limit", paperSearchLimit.value);
  loadPage(search, 1, "push", true);
});

/* Fill the search box and run a search when a suggested topic is clicked. */
document.querySelectorAll("[data-search-term]").forEach((button) => {
  button.addEventListener("click", () => {
    paperSearchInput.value = button.dataset.searchTerm;
    paperSearchForm.requestSubmit();
  });
});

// Topic associations belong to the local catalogue, not Crossref.
const filterSource = document.getElementById("filter-source");
const filterTopic = document.getElementById("filter-topic");
const filters = document.getElementById("filters");
const toggleFilters = document.getElementById("filter-toggle");
const clearFilters = document.getElementById("clear-filters");

function showFilters(open) {
  filters.hidden = !open;
  toggleFilters.setAttribute("aria-expanded", String(open));
}
function updateFilters() {
  filterTopic.disabled = filterSource.value !== "local";
  filterTopic.parentElement.hidden = filterTopic.disabled;
  const count = Array.from(filters.querySelectorAll("input, select")).filter(
    (field) => !field.disabled && field.value.trim()
  ).length;
  clearFilters.hidden = count === 0;
  document.getElementById("filter-count").textContent = count ? `Filters (${count})` : "Filters";
}
toggleFilters.addEventListener("click", () => showFilters(filters.hidden));
filters.addEventListener("input", updateFilters);
filters.addEventListener("invalid", () => showFilters(true), true);
filterSource.addEventListener("change", () => {
  updateFilters();
  if (!filterTopic.disabled) showFilters(true);
});
clearFilters.addEventListener("click", () => {
  for (const field of filters.querySelectorAll("input, select")) field.value = "";
  updateFilters();
  paperSearchInput.focus();
});
updateFilters();

// Restore the same search from a bookmark, browser history or the top search bar.
function restoreSearch() {
  ++requestNumber;
  setSearchBusy(false);
  pageMessage.textContent = "";
  currentSearch = null;
  filterList.replaceChildren();
  resultsHeading.hidden = true;
  pagination.hidden = true;
  paperSearchResults.replaceChildren();
  document.getElementById("search-start").hidden = false;
  setPaperSearchStatus("");
  const params = new URLSearchParams(location.search);
  restoreForm(params);
  showFilters(!clearFilters.hidden);
  if (!params.has("q") && !params.has("source")) return;
  if (params.get("topic_id") && filterSource.value === "local" && !filterTopic.value) {
    setPaperSearchStatus("That topic is unavailable. Choose another topic and search again.", "error");
    showFilters(true);
    return;
  }
  const requested = Number(params.get("page"));
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  if (paperSearchForm.reportValidity()) startSearch(page, "replace", params.has("page"));
}

// Keep both layouts on the same list, so switching preserves results and filters.
const filterList = document.querySelector(".filter-list");
const loadingRows = document.getElementById("search-loading");
const recent = document.getElementById("recent-searches");
const views = document.querySelectorAll("[data-view]");
const sourceChoice = filterSource.querySelector('[value="local"]');
function changeLayout(compact) {
  document.body.classList.toggle("compact", compact);
  for (const button of views)
    button.setAttribute("aria-pressed", String((button.dataset.view === "compact") === compact));
  if (!paperSearchButton.disabled)
    paperSearchButton.querySelector(".pt-button-label").textContent = compact ? "Search" : "Search papers";
  sourceChoice.textContent = compact ? "Catalogue" : "PaperTrail catalogue";
  if (compact) document.querySelector(".pt-search-line").insertBefore(toggleFilters, paperSearchButton);
  else document.querySelector(".pt-filter-toolbar").prepend(toggleFilters);
}
for (const button of views)
  button.onclick = () => {
    appearance.set("pt-results", button.dataset.view);
    changeLayout(button.dataset.view === "compact");
  };
changeLayout(appearance.get("pt-results") !== "cards");

function drawRecent() {
  const list = document.getElementById("recent-list");
  list.replaceChildren();
  const items = activity.items.searches || [];
  recent.hidden = !items.length;
  for (const item of items) {
    const params = new URLSearchParams(item.query);
    const tag = [
      params.get("source") === "local" ? "Catalogue" : "Crossref",
      params.get("q") && params.get("author"),
      params.get("year_from") && "From " + params.get("year_from"),
      params.get("year_to") && "Through " + params.get("year_to"),
      params.get("publication_type")?.replaceAll("-", " "),
      item.page > 1 ? "Page " + item.page : ""
    ]
      .filter(Boolean)
      .join(" · ");
    const link = createPaperText("a", "", item.label);
    link.append(createPaperText("small", "", tag));
    link.href = activity.searchURL(item);
    list.append(link);
  }
}
document.getElementById("clear-recent").onclick = () => {
  delete activity.items.searches;
  activity.save();
  drawRecent();
  paperSearchInput.focus();
};

function refreshFilters() {
  filterList.replaceChildren();
  for (const [name, field] of Object.entries(filterFields)) {
    const value = currentSearch.get(name);
    if (!value) continue;
    const input = document.getElementById(field);
    const option = [...(input.options || [])].find((item) => item.value === value);
    const label =
      option?.textContent || (name === "year_from" ? "From " : name === "year_to" ? "Through " : "") + value;
    const chip = createPaperText("button", "remove-filter", label);
    chip.type = "button";
    chip.setAttribute("aria-label", "Remove filter " + label);
    chip.insertAdjacentHTML("beforeend", PaperTrailUI.icon("close"));
    chip.onclick = () => {
      const query = new URLSearchParams(currentSearch);
      query.delete(name);
      restoreForm(query);
      if (
        query.get("source") !== "local" &&
        query.get("q").trim().length < 2 &&
        !Object.keys(filterFields).some((k) => query.has(k))
      ) {
        history.pushState(null, "", location.pathname);
        restoreSearch();
        paperSearchInput.focus();
        return;
      }
      loadPage(query, 1, "push", true);
    };
    filterList.append(chip);
  }
}

featureAccountReady.then(async (user) => {
  if (!user) return;
  drawRecent();
  const initial = new URLSearchParams(location.search);
  const needsTopic = initial.get("source") === "local" && initial.has("topic_id");
  if (!needsTopic) restoreSearch();
  const initialRequest = requestNumber;
  try {
    const data = await PaperTrailAPI.get("/research-topics/");
    for (const topic of data.topics || []) filterTopic.add(new Option(topic.topic_name, topic.topic_id));
  } catch (error) {
    filterTopic.replaceChildren(new Option("Topics unavailable", ""));
  }
  if (needsTopic && initialRequest === requestNumber) restoreSearch();
  window.addEventListener("popstate", restoreSearch);
});
