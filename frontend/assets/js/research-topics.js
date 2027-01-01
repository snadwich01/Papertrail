/* Load the personal research-topic library and allow signed-in users to add topics. */
const topicCreateForm = document.getElementById("topic-create-form");
const topicNameInput = document.getElementById("topic-name");
const topicCreateButton = document.getElementById("topic-create-button");
const topicCreateStatus = document.getElementById("topic-create-status");
const topicListStatus = document.getElementById("topic-list-status");
const topicList = document.getElementById("topic-list");
const topicListCount = document.getElementById("topic-list-count");

function topicElement(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className || "";
  element.textContent = value == null ? "" : String(value);
  return element;
}

function setTopicStatus(element, message, type = "") {
  element.textContent = message;
  element.className = `pt-search-status ${type}`.trim();
}

function topicEmptyState(title, description) {
  const empty = document.createElement("div");
  empty.className = "pt-feature-empty-state";
  empty.append(
    topicElement("span", "pt-feature-empty-icon", "#"),
    topicElement("h3", "", title),
    topicElement("p", "", description)
  );
  return empty;
}

function renderTopicCard(topic) {
  const card = document.createElement("article");
  card.className = "pt-topic-card";

  const top = document.createElement("div");
  top.className = "pt-topic-card-top";
  top.appendChild(PaperTrailUI.iconBox("topic", "sand"));
  top.appendChild(
    topicElement(
      "span",
      "pt-topic-paper-count",
      `${Number(topic.paper_count) || 0} ${(Number(topic.paper_count) || 0) === 1 ? "paper" : "papers"}`
    )
  );

  const title = topicElement("h3", "pt-topic-card-title", topic.topic_name);
  const actions = document.createElement("div");
  actions.className = "pt-topic-card-actions";

  const open = document.createElement("a");
  open.className = "pt-project-open-link";
  open.href = `topic-details.html?id=${encodeURIComponent(topic.topic_id)}`;
  open.textContent = "Explore topic →";

  const deleteButton = document.createElement("button");
  deleteButton.className = "pt-topic-delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Delete";
  deleteButton.setAttribute("aria-label", `Delete topic ${topic.topic_name}`);
  deleteButton.addEventListener("click", () => deleteResearchTopic(topic, deleteButton));

  actions.append(open, deleteButton);
  card.append(top, title, actions);
  return card;
}

// Match the names of topics already loaded for this account.
let collection = [];
const listFilter = document.getElementById("list-filter");
function displayCollection() {
  if (topicListStatus.classList.contains("error")) return;
  const query = listFilter.value.toLowerCase().trim();
  const matches = collection.filter((item) => item.topic_name.toLowerCase().includes(query));
  topicListCount.textContent = `${matches.length} ${matches.length === 1 ? "topic" : "topics"}`;
  topicList.replaceChildren();
  setTopicStatus(topicListStatus, "");
  if (!matches.length) {
    topicList.appendChild(
      topicEmptyState(
        collection.length ? "No matching topics" : "No topics yet",
        collection.length
          ? "Try another search or clear the filter."
          : "Choose New topic to create your first topic."
      )
    );
  }
  for (const item of matches) topicList.appendChild(renderTopicCard(item));
}
listFilter.addEventListener("input", displayCollection);

async function deleteResearchTopic(topic, deleteButton) {
  const paperCount = Number(topic.paper_count) || 0;
  const detail = paperCount
    ? ` This will also remove its ${paperCount} paper ${paperCount === 1 ? "association" : "associations"}. The papers themselves will not be deleted.`
    : " The papers in your catalogue will not be affected.";
  const confirmed = window.confirm(`Delete the topic “${topic.topic_name}”?${detail}`);
  if (!confirmed) return;

  deleteButton.disabled = true;
  deleteButton.textContent = "Deleting…";

  try {
    await PaperTrailAPI.delete(`/research-topics/${encodeURIComponent(topic.topic_id)}`);
    await loadResearchTopics().then(() => {
  if (new URLSearchParams(window.location.search).get("deleted") === "1") {
    setTopicStatus(topicListStatus, "Research topic deleted successfully.", "success");
    window.history.replaceState({}, "", "research-topics.html");
  }
});
    setTopicStatus(topicListStatus, `Deleted “${topic.topic_name}”.`, "success");
  } catch (error) {
    deleteButton.disabled = false;
    deleteButton.textContent = "Delete";
    setTopicStatus(topicListStatus, error.message || "The topic could not be deleted.", "error");
  }
}

async function loadResearchTopics() {
  setTopicStatus(topicListStatus, "Loading your research topics…");

  try {
    const result = await PaperTrailAPI.get("/research-topics/");
    const topics = result.topics || [];
    const linkedTopics = topics.filter((topic) => Number(topic.paper_count) > 0).length;
    const totalConnections = topics.reduce((sum, topic) => sum + (Number(topic.paper_count) || 0), 0);

    document.getElementById("topic-total-count").textContent = result.total_topics ?? topics.length;
    document.getElementById("topic-used-count").textContent = linkedTopics;
    document.getElementById("topic-link-count").textContent = totalConnections;
    collection = topics;
    displayCollection();
  } catch (error) {
    topicListCount.textContent = "Unavailable";
    topicList.replaceChildren(topicEmptyState("Research topics could not load.", error.message));
    setTopicStatus(topicListStatus, error.message, "error");
  }
}

topicCreateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (topicCreateButton.disabled) return;
  const topicName = topicNameInput.value.trim();

  if (topicName.length < 2) {
    setTopicStatus(topicCreateStatus, "Enter a topic name containing at least two characters.", "error");
    topicNameInput.focus();
    return;
  }

  topicCreateButton.disabled = true;
  topicCreateButton.textContent = "Creating…";

  try {
    const created = await PaperTrailAPI.post("/research-topics/", { topic_name: topicName });
    topicCreateForm.reset();
    document.getElementById("create-dialog").close();
    setTopicStatus(topicCreateStatus, "");
    document.getElementById("creation-message").textContent = `Created “${created.topic_name}”.`;
    listFilter.value = "";
    await loadResearchTopics().then(() => {
  if (new URLSearchParams(window.location.search).get("deleted") === "1") {
    setTopicStatus(topicListStatus, "Research topic deleted successfully.", "success");
    window.history.replaceState({}, "", "research-topics.html");
  }
});
  } catch (error) {
    setTopicStatus(topicCreateStatus, error.message, "error");
  } finally {
    topicCreateButton.disabled = false;
    topicCreateButton.textContent = "Create topic";
  }
});

loadResearchTopics().then(() => {
  if (new URLSearchParams(window.location.search).get("deleted") === "1") {
    setTopicStatus(topicListStatus, "Research topic deleted successfully.", "success");
    window.history.replaceState({}, "", "research-topics.html");
  }
});
