/* Each section uses the existing signed-in APIs and can finish loading independently. */
const dashboardElement = (id) => document.getElementById(id);

function dashboardText(tag, value, className = "") {
  const element = document.createElement(tag);
  element.textContent = value;
  element.className = className;
  return element;
}

function emptyList(list, message, linkText, href) {
  const empty = dashboardText("div", "", "pt-data-empty");
  const link = dashboardText("a", linkText);
  link.href = href;
  empty.append(dashboardText("p", message), link);
  list.append(empty);
}

// Database content always goes through textContent. Only local page links are used.
function dashboardRow(list, icon, title, description, href) {
  const row = document.createElement("a");
  row.className = "pt-data-row";
  row.href = href;
  const text = document.createElement("div");
  text.append(dashboardText("strong", title), dashboardText("small", description));
  row.append(PaperTrailUI.iconBox(icon), text);
  const arrow = document.createElement("span");
  arrow.innerHTML = PaperTrailUI.icon("right");
  row.append(arrow);
  list.append(row);
}

function renderBookmarks(list, papers) {
  if (!papers.length)
    return emptyList(list, "Bookmark a paper to keep it here.", "Discover papers", "discover-papers.html");
  for (const paper of papers.slice(0, 4)) {
    const date = new Date(paper.saved_at);
    const saved =
      paper.saved_at && !Number.isNaN(date.getTime())
        ? "Saved " + date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
        : "";
    const meta = [paper.publication_year, paper.publication_type?.replaceAll("-", " "), saved];
    dashboardRow(
      list,
      "saved",
      paper.title,
      meta.filter(Boolean).join(" · "),
      `saved-papers.html#paper-${encodeURIComponent(paper.paper_id)}`
    );
  }
}

function renderProjects(list, projects) {
  if (!projects.length)
    return emptyList(
      list,
      "Start a project to share papers with a team.",
      "New project",
      "projects.html?new=1"
    );
  for (const project of projects.slice(0, 4)) {
    const owner =
      project.your_role === "owner"
        ? "You own this project"
        : "Owner · " + (project.owner_name || "Project team");
    dashboardRow(
      list,
      "project",
      project.project_name,
      owner,
      `project-details.html?id=${encodeURIComponent(project.project_id)}`
    );
  }
}

function renderTopics(list, topics) {
  if (!topics.length)
    return emptyList(
      list,
      "Group your papers into private topics.",
      "New topic",
      "research-topics.html?new=1"
    );
  for (const topic of topics.slice(0, 4)) {
    const count = Number(topic.paper_count) || 0;
    dashboardRow(
      list,
      "topic",
      topic.topic_name,
      `${count} ${count === 1 ? "paper" : "papers"}`,
      `topic-details.html?id=${encodeURIComponent(topic.topic_id)}`
    );
  }
}

// The ring counts all statuses in the selected project, independently of the queue filter.
const projectChoice = dashboardElement("review-project");
let allReviews = [];
function filterReviews() {
  const id = projectChoice.value;
  myReviews = allReviews.filter((item) => !id || String(item.project_id) === id);
  reviewPage = 0;
  reviewFilter = "open";
  updateRing();
  showReviewPage();
  lockReviews(false);
  reviewMessage("");
}
projectChoice.onchange = filterReviews;
const reviewLabels = { completed: "Completed", "in progress": "In progress", "not started": "Not started" };
const reviewList = dashboardElement("assignments-list");
const reviewRing = dashboardElement("progress-ring");
const reviewChoices = document.querySelectorAll("[data-review]");
const reviewPageSize = 4;
let myReviews = [];
let reviewFilter = "open";
let reviewPage = 0;
let savingReview = false;

function reviewMessage(message, failed = false) {
  const feedback = dashboardElement("queue-message");
  feedback.textContent = message;
  feedback.classList.toggle("failed", failed);
}

function updateRing() {
  const total = myReviews.length;
  const completed = myReviews.filter((item) => item.status === "completed").length;
  const ongoing = myReviews.filter((item) => item.status === "in progress").length;
  const left = total - completed;
  const percent = total ? Math.round((100 * completed) / total) : 0;
  if (left || !total) reviewRing.classList.remove("finished");
  reviewRing.style.setProperty("--done", (total ? (100 * completed) / total : 0) + "%");
  reviewRing.style.setProperty("--started", (total ? (100 * (completed + ongoing)) / total : 0) + "%");
  reviewRing.setAttribute("aria-label", `${percent}% complete. Show ${left} unfinished reviews`);
  dashboardElement("progress-percent").textContent = percent + "%";
  dashboardElement("progress-left").textContent = total ? (left ? `${left} left` : "All done") : "0 left";
  dashboardElement("count-completed").textContent = completed;
  dashboardElement("count-in-progress").textContent = ongoing;
  dashboardElement("count-not-started").textContent = left - ongoing;
  const next =
    myReviews.find((item) => item.status === "in progress") ||
    myReviews.find((item) => item.status === "not started");
  const resume = dashboardElement("resume-review");
  resume.hidden = !next;
  if (next) {
    resume.href = "personal-notes.html?paper_id=" + encodeURIComponent(next.paper_id);
    resume.title = next.title;
    resume.setAttribute("aria-label", "Resume review of " + next.title);
  }
  const projectParam = projectChoice.value ? "?review_project=" + projectChoice.value : "";
  dashboardElement("all-assignments").href = "assignments.html" + projectParam;
  for (const choice of reviewChoices) {
    const count = myReviews.filter((row) => row.status === choice.dataset.review).length;
    choice.title = count + " of " + total + " reviews · " + reviewLabels[choice.dataset.review];
  }
  dashboardElement("progress-description").textContent = total
    ? `${completed} of ${total} ${total === 1 ? "review" : "reviews"} complete`
    : "No reviews assigned yet";
}

function createReviewRow(item) {
  const row = dashboardText("article", "", "pt-review-item");
  const link = dashboardText("a", "", "pt-review-info");
  link.href = `assignments.html#assignment-${encodeURIComponent(item.assignment_id)}`;
  link.title = item.title;
  const text = document.createElement("div");
  text.append(dashboardText("strong", item.title), dashboardText("small", item.project_name));
  link.append(PaperTrailUI.iconBox("paper"), text);

  // Keep the dropdown separate from the link so changing status never navigates away.
  const picker = dashboardText("div", "", "pt-review-picker " + item.status.replaceAll(" ", "-"));
  const select = document.createElement("select");
  select.setAttribute("aria-label", `Review status for ${item.title} in ${item.project_name}`);
  select.dataset.reviewId = item.assignment_id;
  for (const status of ["not started", "in progress", "completed"]) {
    select.add(new Option(reviewLabels[status], status));
  }
  select.value = item.status;
  select.addEventListener("change", () => saveReview(item, select));
  const chevron = document.createElement("span");
  chevron.innerHTML = PaperTrailUI.icon("down");
  picker.append(select, chevron);
  row.append(link, picker);
  return row;
}

function showReviewPage() {
  const open = reviewFilter === "open";
  const visible = open
    ? [
        ...myReviews.filter((item) => item.status === "in progress"),
        ...myReviews.filter((item) => item.status === "not started")
      ]
    : myReviews.filter((item) => item.status === reviewFilter);
  const title = open ? "Review queue" : reviewLabels[reviewFilter];
  dashboardElement("queue-title").textContent = title;
  dashboardElement("queue-total").textContent = visible.length;
  const link = dashboardElement("queue-link");
  link.href =
    "assignments.html?status=" +
    encodeURIComponent(reviewFilter) +
    (projectChoice.value ? "&review_project=" + projectChoice.value : "");
  link.setAttribute(
    "aria-label",
    open ? "View all unfinished reviews" : `View all reviews with status ${title}`
  );
  reviewRing.setAttribute("aria-pressed", String(open));
  dashboardElement("queue-open").hidden = open;
  dashboardElement("all-assignments").hidden = !open;
  for (const button of reviewChoices) {
    button.setAttribute("aria-pressed", String(reviewFilter === button.dataset.review));
  }

  // The last item may have moved out of the filter after a successful update.
  reviewPage = Math.min(reviewPage, Math.max(0, Math.ceil(visible.length / reviewPageSize) - 1));
  const start = reviewPage * reviewPageSize;
  const end = Math.min(start + reviewPageSize, visible.length);
  dashboardElement("queue-paging").hidden = visible.length <= reviewPageSize;
  dashboardElement("queue-prev").disabled = reviewPage === 0;
  dashboardElement("queue-next").disabled = end === visible.length;
  dashboardElement("queue-range").textContent = visible.length
    ? `${start + 1}–${end} of ${visible.length}`
    : "";
  reviewList.replaceChildren();
  if (!myReviews.length) {
    emptyList(reviewList, "Papers assigned to you will appear here.", "Browse projects", "projects.html");
  } else if (!visible.length) {
    if (open)
      emptyList(
        reviewList,
        projectChoice.value
          ? "All your reviews in this project are complete."
          : "All your reviews are complete.",
        "View assignments",
        "assignments.html"
      );
    else reviewList.append(dashboardText("p", "No reviews with this status.", "pt-loading-state"));
  } else {
    for (const item of visible.slice(start, end)) reviewList.append(createReviewRow(item));
  }
}

function lockReviews(busy) {
  projectChoice.disabled = busy || !allReviews.length;
  reviewList.setAttribute("aria-busy", String(busy));
  for (const control of document.querySelectorAll(
    ".pt-review-picker select, [data-review], #progress-ring, #queue-open"
  )) {
    control.disabled = busy || !myReviews.length;
  }
}

async function saveReview(item, select) {
  if (savingReview || item.status === select.value) return;
  const position = Array.from(reviewList.querySelectorAll("select")).indexOf(select);
  savingReview = true;
  lockReviews(true);
  dashboardElement("queue-prev").disabled = dashboardElement("queue-next").disabled = true;
  reviewMessage("Saving…");
  try {
    // Use the same verified update as Assignments. Only change the counts after it succeeds.
    const result = await PaperTrailAPI.put(`/assignments/${item.assignment_id}/status`, {
      status: select.value
    });
    item.status = result.status;
    updateRing();
    reviewMessage("Status saved.");
    if (item.status === "completed" && myReviews.every((row) => row.status === "completed")) {
      reviewRing.classList.remove("finished");
      requestAnimationFrame(() => reviewRing.classList.add("finished"));
      notifyUser(
        projectChoice.value
          ? "All your reviews in this project are complete!"
          : "All your reviews are complete!"
      );
    }
  } catch (error) {
    reviewMessage(error.message + " Your previous status is shown.", true);
  } finally {
    savingReview = false;
    showReviewPage();
    lockReviews(false);
    const pickers = Array.from(reviewList.querySelectorAll("select"));
    const next =
      pickers.find((field) => field.dataset.reviewId === String(item.assignment_id)) ||
      pickers[Math.min(position, pickers.length - 1)] ||
      reviewRing;
    if (document.activeElement === document.body) next.focus({ preventScroll: true });
  }
}

function chooseReviews(filter) {
  reviewFilter = filter;
  reviewPage = 0;
  reviewMessage("");
  showReviewPage();
}

// The coloured sectors run clockwise from twelve. The centre and keyboard reset the list.
function reviewSegment(event) {
  const box = reviewRing.getBoundingClientRect();
  const x = event.clientX - box.left - box.width / 2;
  const y = event.clientY - box.top - box.height / 2;
  const radius = Math.hypot(x, y);
  if (radius < reviewRing.firstElementChild.getBoundingClientRect().width / 2 || radius > box.width / 2)
    return null;
  const angle = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  const index = angle * myReviews.length;
  const done = Number(dashboardElement("count-completed").textContent);
  const ongoing = Number(dashboardElement("count-in-progress").textContent);
  return reviewChoices[index < done ? 0 : index < done + ongoing ? 1 : 2];
}
reviewRing.addEventListener("click", (event) => {
  const segment = reviewSegment(event);
  chooseReviews(segment?.dataset.review || "open");
  const heading = dashboardElement("queue-heading");
  const top = heading.getBoundingClientRect().top;
  if (top < document.querySelector(".pt-dashboard-topbar").offsetHeight || top > innerHeight - 100)
    heading.scrollIntoView({ block: "start" });
});
reviewRing.addEventListener("pointermove", (event) => {
  if (!myReviews.length || event.pointerType !== "mouse") return;
  const label = reviewSegment(event)?.title || "Show unfinished reviews";
  reviewRing.title = label;
  dashboardElement("progress-description").textContent = label;
});
reviewRing.addEventListener("pointerleave", () => {
  if (myReviews.length) updateRing();
  reviewRing.title = "Show unfinished reviews";
});
dashboardElement("queue-open").addEventListener("click", () => {
  chooseReviews("open");
  reviewRing.focus({ preventScroll: true });
});
for (const button of reviewChoices) {
  button.addEventListener("click", () => chooseReviews(button.dataset.review));
}
for (const [id, step] of [
  ["queue-prev", -1],
  ["queue-next", 1]
]) {
  dashboardElement(id).addEventListener("click", () => {
    reviewPage += step;
    reviewMessage("");
    showReviewPage();
    reviewList.querySelector("a")?.focus({ preventScroll: true });
  });
}

function renderAssignments(list, assignments) {
  allReviews = assignments;
  const selected = projectChoice.value;
  projectChoice.replaceChildren(new Option("All projects", ""));
  const projects = new Map(assignments.map((item) => [item.project_id, item.project_name]));
  for (const [id, name] of projects) projectChoice.add(new Option(name, id));
  if (projects.has(Number(selected))) projectChoice.value = selected;
  filterReviews();
}

async function loadSection(endpoint, key, statId, listId, display) {
  const list = dashboardElement(listId);
  list.setAttribute("aria-busy", "true");
  try {
    const data = await PaperTrailAPI.get(endpoint);
    const items = data[key] || [];
    dashboardElement(statId).textContent = items.length;
    list.replaceChildren();
    display(list, items);
  } catch (error) {
    list.replaceChildren();
    const retry = dashboardText("button", "Try again");
    retry.type = "button";
    retry.onclick = () => {
      retry.disabled = true;
      loadSection(endpoint, key, statId, listId, display);
    };
    const empty = dashboardText("div", "", "pt-data-empty");
    empty.append(dashboardText("p", error.message), retry);
    list.append(empty);
    if (key === "assignments") {
      lockReviews(true);
      dashboardElement("queue-paging").hidden = true;
      dashboardElement("progress-description").textContent = "Progress unavailable";
    }
  } finally {
    list.removeAttribute("aria-busy");
  }
}

const switches = document.querySelectorAll(".pt-switch button");
for (const button of switches) {
  button.addEventListener("click", () => {
    for (const tab of switches) {
      tab.setAttribute("aria-pressed", String(tab === button));
      dashboardElement(tab.getAttribute("aria-controls")).hidden = tab !== button;
    }
    dashboardElement("collection-link").href =
      button === switches[0] ? "projects.html" : "research-topics.html";
  });
}

function showContinue() {
  const section = dashboardElement("continue-work");
  const items = dashboardElement("resume-items");
  const { paper, project, searches } = activity.items;
  items.replaceChildren();
  function add(symbol, label, href) {
    const link = dashboardText("a", "");
    link.href = href;
    link.title = label;
    link.innerHTML = PaperTrailUI.icon(symbol);
    link.append(dashboardText("span", label));
    items.append(link);
  }
  if (paper) add("note", paper.title, "personal-notes.html?paper_id=" + encodeURIComponent(paper.id));
  if (searches?.length) add("search", searches[0].label, activity.searchURL(searches[0]));
  if (project) add("project", project.title, "project-details.html?id=" + encodeURIComponent(project.id));
  section.hidden = !items.childElementCount;
}
dashboardElement("clear-history").onclick = () => {
  activity.clear();
  showContinue();
};
const today = new Date();
dashboardElement("current-date").textContent = today.toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
});
featureAccountReady.then((user) => {
  if (!user) return;
  showContinue();
  const name = user.full_name?.trim().split(/\s+/)[0];
  if (name) dashboardElement("welcome-name").append(", ", dashboardText("em", name));
  loadSection("/papers/bookmarks", "papers", "stat-saved-papers", "recent-papers-list", renderBookmarks);
  loadSection("/research-topics/", "topics", "stat-topics", "topics-list", renderTopics);
  loadSection("/projects/", "projects", "stat-projects", "projects-list", renderProjects);
  loadSection(
    "/assignments/my",
    "assignments",
    "stat-assigned-papers",
    "assignments-list",
    renderAssignments
  );
});

// Refresh personal review data when the browser restores this page from history.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && !savingReview) {
    featureAccountReady.then((user) => {
      if (user) {
        activity.start(user.user_id);
        showContinue();
      }
    });
    lockReviews(true);
    reviewMessage("");
    loadSection(
      "/assignments/my",
      "assignments",
      "stat-assigned-papers",
      "assignments-list",
      renderAssignments
    );
  }
});
