/* Load the shared research-topic catalogue and allow signed-in users to add topics. */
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
  top.appendChild(topicElement("span", "pt-topic-card-icon", "#"));
  top.appendChild(topicElement(
    "span",
    "pt-topic-paper-count",
    `${Number(topic.paper_count) || 0} ${(Number(topic.paper_count) || 0) === 1 ? "paper" : "papers"}`
  ));

  const title = topicElement("h3", "pt-topic-card-title", topic.topic_name);
  const description = topicElement(
    "p",
    "pt-topic-card-description",
    Number(topic.paper_count) > 0
      ? "Explore the academic papers connected to this research area."
      : "This topic is ready for its first academic paper."
  );

  const open = document.createElement("a");
  open.className = "pt-project-open-link";
  open.href = `topic-details.html?id=${encodeURIComponent(topic.topic_id)}`;
  open.textContent = "Explore topic →";

  card.append(top, title, description, open);
  return card;
}

async function loadResearchTopics() {
  setTopicStatus(topicListStatus, "Loading the shared topic catalogue…");

  try {
    const result = await PaperTrailAPI.get("/research-topics/");
    const topics = result.topics || [];
    const linkedTopics = topics.filter(topic => Number(topic.paper_count) > 0).length;
    const totalConnections = topics.reduce((sum, topic) => sum + (Number(topic.paper_count) || 0), 0);

    document.getElementById("topic-total-count").textContent = result.total_topics ?? topics.length;
    document.getElementById("topic-used-count").textContent = linkedTopics;
    document.getElementById("topic-link-count").textContent = totalConnections;
    topicListCount.textContent = `${topics.length} ${topics.length === 1 ? "topic" : "topics"}`;

    topicList.replaceChildren();

    if (!topics.length) {
      topicList.appendChild(topicEmptyState(
        "The shared catalogue is ready for its first topic.",
        "Create a research topic above. Everyone in PaperTrail will be able to use it."
      ));
      setTopicStatus(topicListStatus, "No research topics have been created yet.");
      return;
    }

    topics.forEach(topic => topicList.appendChild(renderTopicCard(topic)));
    setTopicStatus(topicListStatus, "Shared research topics loaded.", "success");
  } catch (error) {
    topicListCount.textContent = "Unavailable";
    topicList.replaceChildren(topicEmptyState("Research topics could not load.", error.message));
    setTopicStatus(topicListStatus, error.message, "error");
  }
}

topicCreateForm.addEventListener("submit", async event => {
  event.preventDefault();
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
    setTopicStatus(topicCreateStatus, `“${created.topic_name}” was added to the shared catalogue.`, "success");
    await loadResearchTopics();
  } catch (error) {
    setTopicStatus(topicCreateStatus, error.message, "error");
  } finally {
    topicCreateButton.disabled = false;
    topicCreateButton.textContent = "Create topic";
  }
});

loadResearchTopics();
