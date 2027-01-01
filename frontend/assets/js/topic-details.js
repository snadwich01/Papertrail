/* View one private research topic and manage its connected academic papers. */
const topicParams = new URLSearchParams(window.location.search);
const topicId = Number(topicParams.get("id"));

const topicTitle = document.getElementById("topic-detail-title");
const topicDescription = document.getElementById("topic-detail-description");
const topicDetailStatus = document.getElementById("topic-detail-status");
const topicPaperCount = document.getElementById("topic-detail-paper-count");
const deleteTopicButton = document.getElementById("delete-topic-button");
const topicPapersCount = document.getElementById("topic-papers-count");
const topicPapersStatus = document.getElementById("topic-papers-status");
const topicPaperList = document.getElementById("topic-paper-list");
const topicSearchForm = document.getElementById("topic-paper-search-form");
const topicSearchInput = document.getElementById("topic-paper-search-input");
const topicSearchButton = document.getElementById("topic-paper-search-button");
const topicSearchStatus = document.getElementById("topic-paper-search-status");
const topicSearchResults = document.getElementById("topic-paper-search-results");

let currentTopic = null;
let currentTopicPapers = [];

function topicDetailElement(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className || "";
  element.textContent = value == null ? "" : String(value);
  return element;
}

function setTopicDetailStatus(element, message, type = "") {
  element.textContent = message;
  element.className = `pt-search-status ${type}`.trim();
}

function topicDetailEmpty(title, description) {
  const empty = document.createElement("div");
  empty.className = "pt-feature-empty-state";
  empty.append(
    topicDetailElement("span", "pt-feature-empty-icon", "#"),
    topicDetailElement("h3", "", title),
    topicDetailElement("p", "", description)
  );
  return empty;
}

function formatTopicPaperMeta(paper) {
  const details = [];
  if (paper.publication_year) details.push(String(paper.publication_year));
  if (paper.publication_type) details.push(String(paper.publication_type).replace(/-/g, " "));
  if (paper.doi) details.push(`DOI: ${paper.doi}`);
  return details.join(" · ") || `Paper ID: ${paper.paper_id}`;
}

async function deleteCurrentTopic() {
  if (!currentTopic || deleteTopicButton.disabled) return;

  const paperCount = Number(currentTopic.paper_count) || 0;
  const impact = paperCount
    ? ` This will remove ${paperCount} paper ${paperCount === 1 ? "association" : "associations"} from the topic. The papers themselves, bookmarks and notes will remain.`
    : " The papers in your catalogue, bookmarks and notes will remain untouched.";
  if (!window.confirm(`Delete the topic “${currentTopic.topic_name}”?${impact}`)) return;

  deleteTopicButton.disabled = true;
  deleteTopicButton.textContent = "Deleting…";
  setTopicDetailStatus(topicDetailStatus, "Deleting this research topic…");

  try {
    await PaperTrailAPI.delete(`/research-topics/${encodeURIComponent(topicId)}`);
    window.location.assign("research-topics.html?deleted=1");
  } catch (error) {
    setTopicDetailStatus(topicDetailStatus, error.message || "The topic could not be deleted.", "error");
    deleteTopicButton.disabled = false;
    deleteTopicButton.textContent = "Delete topic";
  }
}

async function loadTopicDetails() {
  if (!Number.isInteger(topicId) || topicId <= 0) {
    throw new Error(
      "This topic link is missing a valid topic ID. Return to Research topics and open a topic again."
    );
  }

  currentTopic = await PaperTrailAPI.get(`/research-topics/${topicId}`);
  topicTitle.textContent = currentTopic.topic_name;
  topicDescription.textContent = "Private research topic";
  topicPaperCount.textContent = currentTopic.paper_count ?? 0;
  deleteTopicButton.disabled = false;
  setTopicDetailStatus(topicDetailStatus, "");
}

function renderTopicPaper(paper) {
  const card = document.createElement("article");
  card.className = "pt-topic-paper-card";

  const top = document.createElement("div");
  top.className = "pt-topic-paper-top";
  top.appendChild(topicDetailElement("h3", "pt-topic-paper-title", paper.title || "Untitled academic paper"));

  const meta = topicDetailElement("p", "pt-topic-paper-meta", formatTopicPaperMeta(paper));

  const actions = document.createElement("div");
  actions.className = "pt-topic-paper-actions";

  if (paper.original_link) {
    try {
      const url = new URL(paper.original_link);
      if (url.protocol === "https:" || url.protocol === "http:") {
        const read = document.createElement("a");
        read.href = url.href;
        read.target = "_blank";
        read.rel = "noopener noreferrer";
        read.className = "pt-project-open-link";
        read.textContent = "Read paper";
        actions.appendChild(read);
      }
    } catch {}
  }

  const remove = topicDetailElement("button", "pt-comment-action-button danger", "Remove from topic");
  remove.type = "button";
  remove.addEventListener("click", () => {
    if (remove.dataset.confirming === "yes") {
      removePaperFromTopic(paper.paper_id, remove);
    } else {
      remove.dataset.confirming = "yes";
      remove.textContent = "Confirm remove";
    }
  });
  actions.appendChild(remove);

  card.append(top, meta, actions);
  return card;
}

async function loadTopicPapers() {
  try {
    const result = await PaperTrailAPI.get(`/research-topics/${topicId}/papers`);
    currentTopicPapers = result.papers || [];
    topicPaperCount.textContent = result.total_papers ?? currentTopicPapers.length;
    topicPapersCount.textContent = `${currentTopicPapers.length} ${currentTopicPapers.length === 1 ? "paper" : "papers"}`;
    topicPaperList.replaceChildren();

    if (!currentTopicPapers.length) {
      topicPaperList.appendChild(
        topicDetailEmpty(
          "No papers connected yet.",
          "Search the PaperTrail library above and add the first academic paper to this topic."
        )
      );
      setTopicDetailStatus(topicPapersStatus, "This topic does not have any associated papers yet.");
      return;
    }

    currentTopicPapers.forEach((paper) => topicPaperList.appendChild(renderTopicPaper(paper)));
    setTopicDetailStatus(topicPapersStatus, "");
  } catch (error) {
    topicPapersCount.textContent = "Unavailable";
    topicPaperList.replaceChildren(topicDetailEmpty("Associated papers could not load.", error.message));
    setTopicDetailStatus(topicPapersStatus, error.message, "error");
  }
}

async function removePaperFromTopic(paperId, button) {
  button.disabled = true;
  button.textContent = "Removing…";

  try {
    await PaperTrailAPI.delete(`/research-topics/${topicId}/papers/${paperId}`);
    setTopicDetailStatus(
      topicPapersStatus,
      "The paper was removed from this topic. The paper itself has not been deleted.",
      "success"
    );
    await loadTopicPapers();
    await loadTopicDetails();
  } catch (error) {
    setTopicDetailStatus(topicPapersStatus, error.message, "error");
    button.disabled = false;
    button.textContent = "Remove from topic";
    delete button.dataset.confirming;
  }
}

function renderSearchResult(paper) {
  const card = document.createElement("article");
  card.className = "pt-topic-search-result";

  const info = document.createElement("div");
  info.className = "pt-topic-search-result-info";
  info.append(
    topicDetailElement("strong", "", paper.title || "Untitled academic paper"),
    topicDetailElement("small", "", formatTopicPaperMeta(paper))
  );

  const add = topicDetailElement("button", "pt-comment-action-button primary", "Add to topic");
  add.type = "button";
  add.addEventListener("click", async () => {
    add.disabled = true;
    add.textContent = "Adding…";

    try {
      await PaperTrailAPI.post(`/research-topics/${topicId}/papers`, {
        paper_id: Number(paper.paper_id)
      });
      setTopicDetailStatus(topicSearchStatus, `“${paper.title}” was connected to this topic.`, "success");
      await loadTopicPapers();
      await loadTopicDetails();
      add.textContent = "Added";
    } catch (error) {
      setTopicDetailStatus(topicSearchStatus, error.message, "error");
      add.disabled = false;
      add.textContent = "Add to topic";
    }
  });

  card.append(info, add);
  return card;
}

topicSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = topicSearchInput.value.trim();

  if (query.length < 2) {
    setTopicDetailStatus(topicSearchStatus, "Enter at least two characters to search.", "error");
    topicSearchInput.focus();
    return;
  }

  topicSearchButton.disabled = true;
  topicSearchButton.textContent = "Searching…";
  topicSearchResults.replaceChildren();
  setTopicDetailStatus(
    topicSearchStatus,
    "Searching the PaperTrail library by keyword, title, DOI and author…"
  );

  try {
    const result = await PaperTrailAPI.get(`/papers/local-search?q=${encodeURIComponent(query)}&limit=20`);
    const alreadyConnected = new Set(currentTopicPapers.map((paper) => Number(paper.paper_id)));
    const matches = (result.papers || []).filter((paper) => !alreadyConnected.has(Number(paper.paper_id)));

    if (!matches.length) {
      topicSearchResults.appendChild(
        topicDetailEmpty(
          "No new matching papers found.",
          "Try fewer or different keywords, a DOI or an author name. Matching is case-insensitive, and papers already connected to this topic are not shown."
        )
      );
      setTopicDetailStatus(topicSearchStatus, "No additional matching papers were found.");
    } else {
      matches.forEach((paper) => topicSearchResults.appendChild(renderSearchResult(paper)));
      setTopicDetailStatus(
        topicSearchStatus,
        `${matches.length} ${matches.length === 1 ? "match" : "matches"}`,
        "success"
      );
    }
  } catch (error) {
    setTopicDetailStatus(topicSearchStatus, error.message, "error");
  } finally {
    topicSearchButton.disabled = false;
    topicSearchButton.textContent = "Search papers";
  }
});

deleteTopicButton.addEventListener("click", deleteCurrentTopic);

async function startTopicDetails() {
  try {
    await loadTopicDetails();
    await loadTopicPapers();
  } catch (error) {
    topicTitle.textContent = "Topic unavailable";
    topicDescription.textContent = error.message;
    setTopicDetailStatus(topicDetailStatus, error.message, "error");
    topicPaperList.replaceChildren(
      topicDetailEmpty(
        "This topic could not be loaded.",
        "Return to your topic library and open the topic again."
      )
    );
  }
}

startTopicDetails();
