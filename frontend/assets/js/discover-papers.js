/* This page searches Crossref and lets the signed-in user bookmark useful papers. */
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

  return value.replace(/-/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
}

/* Build one result card from a paper returned by Crossref. */
function createSearchResultCard(paper) {
  const card = document.createElement("article");
  card.className = "pt-paper-result-card";

  const top = document.createElement("div");
  top.className = "pt-paper-result-top";

  const details = document.createElement("div");
  details.className = "pt-paper-result-details";
  details.appendChild(createPaperText("h3", "pt-paper-result-title", paper.title || "Untitled publication"));

  const authors = Array.isArray(paper.authors) ? paper.authors : [];
  const authorText = authors.length > 5
    ? `${authors.slice(0, 5).join(", ")} and ${authors.length - 5} more`
    : authors.join(", ");

  details.appendChild(createPaperText(
    "p",
    "pt-paper-result-authors",
    authorText || "Author information is unavailable."
  ));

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

  const publicationLink = createSafePublicationLink(paper.original_link, "Read publication ↗");
  if (publicationLink) {
    actions.appendChild(publicationLink);
  }

  const saveButton = createPaperText("button", "pt-save-paper-button", "＋ Bookmark paper");
  saveButton.type = "button";

  /* Save the paper record first, then create this user's personal bookmark. */
  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;
    saveButton.textContent = "Saving…";

    try {
      const savedPaper = paper.paper_id ? {paper_id: paper.paper_id} : await PaperTrailAPI.post("/papers/save", {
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

      saveButton.textContent = "✓ Bookmarked";
      saveButton.classList.add("saved");
      saveButton.disabled = true;
      const message = bookmark.already_bookmarked ? "This paper is already in your library." : "Paper saved successfully.";
      card.appendChild(createPaperText("p", "pt-search-status success", message));
      setPaperSearchStatus(message, "success");
    } catch (error) {
      saveButton.disabled = false;
      saveButton.textContent = "＋ Bookmark paper";
      setPaperSearchStatus(error.message, "error");
    }
  });

  actions.appendChild(saveButton);
  card.appendChild(actions);
  return card;
}

/* Display all Crossref papers returned for the current search. */
function renderPaperSearchResults(papers) {
  paperSearchResults.replaceChildren();

  if (!papers.length) {
    paperResultsCount.textContent = "0 results";
    const empty = document.createElement("div");
    empty.className = "pt-feature-empty-state";
    empty.append(
      createPaperText("span", "pt-feature-empty-icon", "⌕"),
      createPaperText("h3", "", "No matching papers found."),
      createPaperText("p", "", "Try a broader keyword or a different phrase.")
    );
    paperSearchResults.appendChild(empty);
    return;
  }

  paperResultsCount.textContent = `${papers.length} ${papers.length === 1 ? "result" : "results"}`;

  papers.forEach((paper) => {
    paperSearchResults.appendChild(createSearchResultCard(paper));
  });
}

/* Ask the backend to search Crossref and return the requested number of papers. */
async function searchAcademicPapers(query) {
  const cleanQuery = query.trim();

  const local = document.getElementById("filter-source").value === "local";
  if (!local && cleanQuery.length < 2 && !["filter-author", "filter-from", "filter-to", "filter-type"].some(id => document.getElementById(id).value.trim())) {
    setPaperSearchStatus("Please enter at least two characters or choose a filter.", "error");
    paperSearchInput.focus();
    return;
  }

  paperSearchButton.disabled = true;
  paperSearchButton.classList.add("loading");
  paperSearchButton.querySelector(".pt-button-label").textContent = "Searching…";
  paperResultsCount.textContent = "Searching";
  setPaperSearchStatus(local ? "Searching the PaperTrail catalogue…" : "Searching Crossref…");
  paperSearchResults.replaceChildren();

  try {
    const limit = Number(paperSearchLimit.value);
    const params = new URLSearchParams({q: cleanQuery, limit});
    for (const [key,id] of Object.entries({author:"filter-author",year_from:"filter-from",year_to:"filter-to",publication_type:"filter-type",topic_id:"filter-topic"})) {
      const value = document.getElementById(id).value.trim();
      if (value && (key !== "topic_id" || local)) params.set(key,value);
    }
    const result = await PaperTrailAPI.get(`/papers/${local ? "local-search" : "search"}?${params}`);
    renderPaperSearchResults(result.papers || []);
    setPaperSearchStatus(`${local ? "PaperTrail" : "Crossref"} returned ${result.total_results || 0} matching results.`);
  } catch (error) {
    paperResultsCount.textContent = "Search failed";
    setPaperSearchStatus(error.message, "error");

    const empty = document.createElement("div");
    empty.className = "pt-feature-empty-state";
    empty.append(
      createPaperText("span", "pt-feature-empty-icon", "!"),
      createPaperText("h3", "", "We couldn't complete that search."),
      createPaperText("p", "", "Check that FastAPI is running and that your computer has an internet connection.")
    );
    paperSearchResults.replaceChildren(empty);
  } finally {
    paperSearchButton.disabled = false;
    paperSearchButton.classList.remove("loading");
    paperSearchButton.querySelector(".pt-button-label").textContent = "Search papers";
  }
}

/* Search when the user submits the form. */
paperSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchAcademicPapers(paperSearchInput.value);
});

/* Fill the search box and run a search when a suggested topic is clicked. */
document.querySelectorAll("[data-search-term]").forEach((button) => {
  button.addEventListener("click", () => {
    paperSearchInput.value = button.dataset.searchTerm;
    searchAcademicPapers(paperSearchInput.value);
  });
});

// Topic associations belong to the local catalogue, not Crossref.
const filterSource = document.getElementById("filter-source");
const filterTopic = document.getElementById("filter-topic");
filterSource.addEventListener("change", () => { filterTopic.disabled = filterSource.value !== "local"; });
document.getElementById("clear-filters").addEventListener("click", () => {
  for (const id of ["filter-author","filter-from","filter-to","filter-type","filter-topic"]) document.getElementById(id).value = "";
});
featureAccountReady.then(async user => {
  if (!user) return;
  try {
    const data = await PaperTrailAPI.get("/research-topics/");
    for (const topic of data.topics || []) filterTopic.add(new Option(topic.topic_name, topic.topic_id));
  } catch (error) { setPaperSearchStatus("Could not load research topics: " + error.message, "error"); }
});
