/* This page loads and manages only the current user's bookmarked papers. */
const savedPaperResults = document.getElementById("saved-paper-results");
const savedPaperCount = document.getElementById("saved-paper-count");
const savedPaperStatus = document.getElementById("saved-paper-status");
const savedPaperFilter = document.getElementById("saved-paper-filter");
const refreshSavedPapersButton = document.getElementById("refresh-saved-papers");

/* Keep the papers in memory so the filter can search without calling the database again. */
let savedPapers = [];
const chosen = new Set();
const pickAll = document.getElementById("pick-all");
const clearChosen = document.getElementById("reset-selection");
const addChosen = document.getElementById("add-selection");
function updateSelection() {
  const boxes = Array.from(savedPaperResults.querySelectorAll(".pick-paper"));
  let count = 0;
  for (const box of boxes) {
    box.checked = chosen.has(Number(box.value));
    if (box.checked) count++;
  }
  pickAll.indeterminate = count > 0 && count < boxes.length;
  pickAll.checked = boxes.length > 0 && count === boxes.length;
  pickAll.disabled = !boxes.length;
  clearChosen.hidden = !chosen.size;
  addChosen.disabled = !chosen.size;
  const hidden = chosen.size - count;
  document.getElementById("selection-count").textContent =
    chosen.size + " selected" + (hidden ? " · " + hidden + " hidden by filter" : "");
}
pickAll.onchange = () => {
  for (const box of savedPaperResults.querySelectorAll(".pick-paper")) {
    if (pickAll.checked) chosen.add(Number(box.value));
    else chosen.delete(Number(box.value));
  }
  updateSelection();
};
clearChosen.onclick = () => {
  chosen.clear();
  updateSelection();
};
addChosen.onclick = () => {
  const batch = savedPapers.filter((p) => chosen.has(Number(p.paper_id)));
  if (batch.length)
    openPaperDestination(batch, (done) => {
      for (const id of done) chosen.delete(Number(id));
      updateSelection();
    });
};

/* Create text elements safely so database values are never treated as HTML. */
function createSavedText(tagName, className, value) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = value || "";
  return element;
}

/* Format the saved date returned by the database. */
function formatSavedDate(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

/* Create a safe link to the original publication when a URL is available. */
function createSavedPublicationLink(url) {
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
    link.textContent = "Read publication";
    return link;
  } catch {
    return null;
  }
}

/* Show a helpful empty message when the user has no matching bookmarks. */
function showSavedEmptyState(title, description) {
  const empty = document.createElement("div");
  empty.className = "pt-feature-empty-state";
  empty.append(
    createSavedText("span", "pt-feature-empty-icon", "▤"),
    createSavedText("h3", "", title),
    createSavedText("p", "", description)
  );
  if (!savedPapers.length) {
    const link = createSavedText("a", "pt-secondary-button", "Discover papers");
    link.href = "discover-papers.html";
    empty.append(link);
  }
  savedPaperResults.replaceChildren(empty);
}

/* Build one saved-paper card with an option to remove only this user's bookmark. */
function createSavedPaperCard(paper) {
  const card = document.createElement("article");
  card.className = "pt-paper-result-card";
  card.id = `paper-${paper.paper_id}`;

  const top = document.createElement("div");
  top.className = "pt-paper-result-top";

  const details = document.createElement("div");
  details.className = "pt-paper-result-details";
  const title = createSavedText("h3", "pt-paper-result-title", "");
  title.append(paperTitle(paper, (editing) => paperPanel(paper, () => paper.paper_id, null, editing)));
  details.append(title);

  const meta = [];
  if (paper.publication_year) {
    meta.push(String(paper.publication_year));
  }
  if (paper.publication_type) {
    meta.push(paper.publication_type.replace(/-/g, " "));
  }
  const savedDate = formatSavedDate(paper.saved_at);
  if (savedDate) {
    meta.push(`Saved ${savedDate}`);
  }

  details.appendChild(
    createSavedText("p", "pt-paper-result-authors", meta.join(" · ") || "Saved in your personal library.")
  );

  const box = document.createElement("input");
  box.type = "checkbox";
  box.className = "pick-paper";
  box.value = paper.paper_id;
  box.setAttribute("aria-label", "Select " + paper.title);
  box.onchange = () => {
    if (box.checked) chosen.add(Number(box.value));
    else chosen.delete(Number(box.value));
    updateSelection();
  };
  top.append(box, details);
  card.appendChild(top);

  if (paper.doi) {
    card.appendChild(createSavedText("p", "pt-paper-doi", `DOI: ${paper.doi}`));
  }

  const actions = document.createElement("div");
  actions.className = "pt-paper-result-actions";

  const publicationLink = createSavedPublicationLink(paper.original_link);
  if (publicationLink) {
    publicationLink.textContent = "Read";
    actions.append(paperActionIcon(publicationLink, "paper"));
  }

  actions.append(savedPaperActions(paper));

  const removeButton = createSavedText("button", "pt-remove-bookmark-button", "Remove bookmark");
  removeButton.type = "button";

  /* Remove only the current user's bookmark; the shared academic paper stays in the database. */
  removeButton.addEventListener("click", async () => {
    if (removeButton.dataset.confirm !== "yes") {
      removeButton.dataset.confirm = "yes";
      removeButton.textContent = "Confirm removal";
      return;
    }
    removeButton.disabled = true;
    removeButton.textContent = "Removing…";

    try {
      await PaperTrailAPI.delete(`/papers/${paper.paper_id}/bookmark`);
      chosen.delete(Number(paper.paper_id));
      const wasRecent = activity.items.paper?.id === paper.paper_id;
      if (wasRecent) {
        delete activity.items.paper;
        activity.save();
      }
      notifyUser("Bookmark removed", async () => {
        await PaperTrailAPI.post("/papers/" + paper.paper_id + "/bookmark");
        if (wasRecent && !activity.items.paper) activity.remember("paper", paper.title, paper.paper_id);
        await loadSavedPapers();
        notifyUser("Bookmark restored");
      });
      savedPapers = savedPapers.filter((item) => item.paper_id !== paper.paper_id);
      renderSavedPapers();
      savedPaperStatus.textContent = "Bookmark removed. The academic paper remains in PaperTrail.";
      savedPaperStatus.className = "pt-search-status success";
    } catch (error) {
      delete removeButton.dataset.confirm;
      removeButton.disabled = false;
      removeButton.textContent = "Remove bookmark";
      savedPaperStatus.textContent = error.message;
      savedPaperStatus.className = "pt-search-status error";
    }
  });

  removeButton.addEventListener("blur", () => {
    if (!removeButton.disabled) {
      removeButton.textContent = "Remove bookmark";
      delete removeButton.dataset.confirm;
    }
  });
  actions.appendChild(removeButton);
  card.appendChild(actions);
  return card;
}

/* Display the bookmarked papers after applying the user's optional text filter. */
function renderSavedPapers() {
  const filter = savedPaperFilter.value.trim().toLowerCase();
  const filteredPapers = savedPapers.filter((paper) => {
    const searchableText = [paper.title, paper.doi, paper.publication_year, paper.publication_type]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(filter);
  });

  const sort = document.getElementById("sort-bookmarks").value;
  // The API returns newest first. Sorting a filtered copy preserves that order.
  if (sort === "old") filteredPapers.reverse();
  if (sort === "year") filteredPapers.sort((a, b) => (b.publication_year || 0) - (a.publication_year || 0));
  if (sort === "title") filteredPapers.sort((a, b) => a.title.localeCompare(b.title));
  const total = savedPapers.length;
  const noun = total === 1 ? "paper" : "papers";
  savedPaperCount.textContent = filter ? `${filteredPapers.length} of ${total} ${noun}` : `${total} ${noun}`;

  document.querySelector(".selection-bar").hidden = !savedPapers.length;
  if (!savedPapers.length) {
    showSavedEmptyState(
      "Your reading list is empty.",
      "Visit Discover papers to search Crossref and bookmark academic papers for your personal library."
    );
    return;
  }

  if (!filteredPapers.length) {
    showSavedEmptyState(
      "No bookmarked papers match that filter.",
      "Try another title, DOI or publication year."
    );
    updateSelection();
    return;
  }

  savedPaperResults.replaceChildren();
  filteredPapers.forEach((paper) => {
    savedPaperResults.appendChild(createSavedPaperCard(paper));
  });
  updateSelection();
}

/* Load this user's bookmarks from the protected PaperTrail endpoint. */
async function loadSavedPapers() {
  refreshSavedPapersButton.disabled = true;
  refreshSavedPapersButton.textContent = "Loading…";
  savedPaperStatus.textContent = "Loading your personal reading list…";
  savedPaperStatus.className = "pt-search-status";

  try {
    const result = await PaperTrailAPI.get("/papers/bookmarks");
    savedPapers = result.papers || [];
    const ids = new Set(savedPapers.map((p) => Number(p.paper_id)));
    for (const id of chosen) if (!ids.has(id)) chosen.delete(id);
    renderSavedPapers();

    savedPaperStatus.textContent = "";
    PaperTrailUI.revealLinkedRow();
    savedPaperStatus.className = "pt-search-status";
  } catch (error) {
    document.querySelector(".selection-bar").hidden = true;
    showSavedEmptyState("Your bookmarked papers could not load.", error.message);
    savedPaperStatus.textContent = "Check that FastAPI is running, then refresh this list.";
    savedPaperStatus.className = "pt-search-status error";
  } finally {
    refreshSavedPapersButton.disabled = false;
    refreshSavedPapersButton.textContent = "Refresh";
  }
}

/* Filter the bookmarked papers already loaded from the database. */
savedPaperFilter.addEventListener("input", renderSavedPapers);
document.getElementById("sort-bookmarks").addEventListener("change", renderSavedPapers);

/* Reload the user's bookmarks when the refresh button is clicked. */
refreshSavedPapersButton.addEventListener("click", loadSavedPapers);

/* Load the personal library when this page opens. */
loadSavedPapers();
