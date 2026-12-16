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
    authorText || "Author information was not supplied by Crossref."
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

  const saveButton = createPaperText("button", "pt-save-paper-button", "＋ Add to my library");
  saveButton.type = "button";

  /* Save the paper record first, then create this user's personal bookmark. */
  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;
    saveButton.textContent = "Saving…";

    try {
      const savedPaper = await PaperTrailAPI.post("/papers/save", {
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

      await PaperTrailAPI.post(`/papers/${savedPaper.paper_id}/bookmark`);

      saveButton.textContent = "✓ Added to my library";
      saveButton.classList.add("saved");
      saveButton.disabled = true;
      setPaperSearchStatus("Paper added to your personal reading list. You can find it under Saved papers.", "success");
    } catch (error) {
      saveButton.disabled = false;
      saveButton.textContent = "＋ Add to my library";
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

  if (cleanQuery.length < 2) {
    setPaperSearchStatus("Please enter at least two characters.", "error");
    paperSearchInput.focus();
    return;
  }

  paperSearchButton.disabled = true;
  paperSearchButton.classList.add("loading");
  paperSearchButton.querySelector(".pt-button-label").textContent = "Searching…";
  paperResultsCount.textContent = "Searching";
  setPaperSearchStatus("Searching Crossref for academic publications…");
  paperSearchResults.replaceChildren();

  try {
    const limit = Number(paperSearchLimit.value);
    const result = await PaperTrailAPI.get(
      `/papers/search?q=${encodeURIComponent(cleanQuery)}&limit=${limit}`
    );

    renderPaperSearchResults(result.papers || []);
    setPaperSearchStatus(
      `Crossref returned ${result.total_results || 0} results for “${cleanQuery}”.`
    );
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
