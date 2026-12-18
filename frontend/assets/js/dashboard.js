/* This file loads the signed-in account and real dashboard data from FastAPI. */
const dashboardToken = localStorage.getItem("papertrail_access_token");

/* Send visitors without a login token back to the login page. */
if (!dashboardToken) {
  window.location.href = "login.html";
}

/* Find a dashboard element by its ID. */
function dashboardElement(id) {
  return document.getElementById(id);
}

/* Put a value into a dashboard statistic card. */
function setDashboardText(id, value) {
  const element = dashboardElement(id);
  if (element) {
    element.textContent = value;
  }
}

/* Remove the saved login information when the session is no longer valid. */
function clearDashboardLogin() {
  localStorage.removeItem("papertrail_access_token");
  localStorage.removeItem("papertrail_user_id");
  localStorage.removeItem("papertrail_full_name");
}

/* Format a database date so it is easier to read. */
function formatDashboardDate(value) {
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

/* Create a safe text element without inserting database text as HTML. */
function createDashboardText(tagName, className, value) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = value || "";
  return element;
}

/* Show a helpful message when a list has no records or cannot be loaded. */
function showDashboardMessage(containerId, title, description, isError = false) {
  const container = dashboardElement(containerId);
  container.replaceChildren();

  const emptyState = document.createElement("div");
  emptyState.className = isError ? "pt-data-empty error" : "pt-data-empty";

  const icon = createDashboardText("span", "pt-data-empty-icon", isError ? "!" : "✳");
  const heading = createDashboardText("strong", "", title);
  const message = createDashboardText("span", "", description);

  emptyState.append(icon, heading, message);
  container.appendChild(emptyState);
}

/* Create the icon, title and description shared by dashboard list rows. */
function createDashboardRow(iconText, iconColour, title, description) {
  const row = document.createElement("div");
  row.className = "pt-data-row";

  const icon = createDashboardText("span", `pt-row-icon ${iconColour || ""}`, iconText);
  const content = document.createElement("div");
  content.className = "pt-row-content";
  content.appendChild(createDashboardText("strong", "pt-row-title", title));
  content.appendChild(createDashboardText("span", "pt-row-meta", description));

  row.append(icon, content);
  return { row, content };
}

/* Display the user's most recently bookmarked academic papers. */
function renderSavedPapers(papers) {
  const container = dashboardElement("recent-papers-list");
  container.replaceChildren();

  if (!papers.length) {
    showDashboardMessage(
      "recent-papers-list",
      "Your reading list is empty.",
      "When you bookmark an academic paper, it will appear here."
    );
    return;
  }

  papers.slice(0, 4).forEach((paper) => {
    const details = [];
    if (paper.publication_year) {
      details.push(String(paper.publication_year));
    }
    const savedDate = formatDashboardDate(paper.saved_at);
    if (savedDate) {
      details.push(`Saved ${savedDate}`);
    }
    if (paper.doi) {
      details.push(`DOI: ${paper.doi}`);
    }

    const { row } = createDashboardRow(
      "P",
      "",
      paper.title,
      details.join(" · ") || "Saved in your personal library"
    );
    container.appendChild(row);
  });
}

/* Display the projects where the logged-in user is a member or owner. */
function renderProjects(projects) {
  const container = dashboardElement("projects-list");
  container.replaceChildren();

  if (!projects.length) {
    showDashboardMessage(
      "projects-list",
      "No projects yet.",
      "When you create a project or join a team, it will appear here."
    );
    return;
  }

  projects.slice(0, 4).forEach((project) => {
    const { row, content } = createDashboardRow(
      "⌂",
      "terracotta",
      project.project_name,
      `Owner: ${project.owner_name || "Not available"}`
    );

    if (project.description) {
      content.appendChild(createDashboardText("span", "pt-row-description", project.description));
    }

    const role = createDashboardText(
      "span",
      `pt-role-pill ${project.your_role === "owner" ? "owner" : ""}`,
      project.your_role || "member"
    );
    const side = document.createElement("div");
    side.className = "pt-row-side";
    side.appendChild(role);

    const openLink = document.createElement("a");
    openLink.className = "pt-view-all-link";
    openLink.href = `project-details.html?id=${encodeURIComponent(project.project_id)}`;
    openLink.textContent = "Open";
    side.appendChild(openLink);

    row.appendChild(side);
    container.appendChild(row);
  });
}

/* Display research topics from the shared PaperTrail topic catalogue. */
function renderResearchTopics(topics) {
  const container = dashboardElement("topics-list");
  container.replaceChildren();

  if (!topics.length) {
    showDashboardMessage(
      "topics-list",
      "No research topics yet.",
      "Research topics will appear here when they are added to PaperTrail."
    );
    return;
  }

  topics.slice(0, 5).forEach((topic) => {
    const { row } = createDashboardRow(
      "#",
      "sand",
      topic.topic_name,
      `${topic.paper_count || 0} ${Number(topic.paper_count) === 1 ? "paper" : "papers"} connected`
    );

    const openLink = document.createElement("a");
    openLink.className = "pt-view-all-link";
    openLink.href = `topic-details.html?id=${encodeURIComponent(topic.topic_id)}`;
    openLink.textContent = "Open";
    const side = document.createElement("div");
    side.className = "pt-row-side";
    side.appendChild(openLink);
    row.appendChild(side);

    container.appendChild(row);
  });
}

/* Display the papers assigned to the currently logged-in member. */
function renderAssignments(assignments) {
  const container = dashboardElement("assignments-list");
  container.replaceChildren();

  if (!assignments.length) {
    showDashboardMessage(
      "assignments-list",
      "No papers assigned to you.",
      "When a project owner assigns you a paper, it will appear in this review queue."
    );
    return;
  }

  assignments.slice(0, 5).forEach((assignment) => {
    const details = [assignment.project_name || "Research project"];
    if (assignment.publication_year) {
      details.push(String(assignment.publication_year));
    }

    const { row } = createDashboardRow(
      "R",
      "terracotta",
      assignment.title,
      details.join(" · ")
    );

    const statusText = assignment.status || "not started";
    const statusClass = statusText.toLowerCase().replace(/\s+/g, "-");
    const badge = createDashboardText(
      "span",
      `pt-status-pill ${statusClass}`,
      statusText
    );
    const side = document.createElement("div");
    side.className = "pt-row-side";
    side.appendChild(badge);
    row.appendChild(side);
    container.appendChild(row);
  });
}

/* Calculate the circular progress ring from the member's assignment statuses. */
function renderReviewProgress(assignments) {
  const total = assignments.length;
  const completed = assignments.filter(item => item.status === "completed").length;
  const inProgress = assignments.filter(item => item.status === "in progress").length;
  const notStarted = total - completed - inProgress;
  const percentage = total ? Math.round((completed / total) * 100) : 0;

  const completedDegrees = total ? (completed / total) * 360 : 0;
  const inProgressEndDegrees = total
    ? ((completed + inProgress) / total) * 360
    : 0;

  const ring = dashboardElement("progress-ring");
  ring.style.background = total
    ? `conic-gradient(var(--pt-sage) 0deg ${completedDegrees}deg, var(--pt-terracotta) ${completedDegrees}deg ${inProgressEndDegrees}deg, #e7d6c5 ${inProgressEndDegrees}deg 360deg)`
    : "conic-gradient(#e7d6c5 0deg 360deg)";

  ring.setAttribute(
    "aria-label",
    `Review progress: ${percentage} percent completed, ${completed} completed, ${inProgress} in progress, ${notStarted} not started`
  );

  setDashboardText("progress-percent", `${percentage}%`);
  setDashboardText("count-not-started", notStarted);
  setDashboardText("count-in-progress", inProgress);
  setDashboardText("count-completed", completed);

  if (!total) {
    setDashboardText("progress-heading", "No assigned papers yet.");
    setDashboardText(
      "progress-description",
      "When a project owner assigns you a paper, your review progress will appear here."
    );
    setDashboardText("progress-footnote-text", "Progress will be calculated from your own assignment statuses.");
    return;
  }

  setDashboardText(
    "progress-heading",
    completed === total
      ? "All your reviews are complete. Nice work!"
      : `${completed} of ${total} reviews completed.`
  );
  setDashboardText(
    "progress-description",
    `${inProgress} in progress · ${notStarted} not started · ${completed} completed.`
  );
  setDashboardText(
    "progress-footnote-text",
    `Based on ${total} paper ${total === 1 ? "assignment" : "assignments"} linked to your account.`
  );
}

/* Load the real dashboard lists without letting one failed section break the others. */
async function loadDashboardData() {
  const results = await Promise.allSettled([
    PaperTrailAPI.get("/papers/bookmarks"),
    PaperTrailAPI.get("/projects/"),
    PaperTrailAPI.get("/assignments/my"),
    PaperTrailAPI.get("/research-topics/")
  ]);

  const [savedResult, projectsResult, assignmentsResult, topicsResult] = results;

  if (savedResult.status === "fulfilled") {
    const papers = savedResult.value.papers || [];
    setDashboardText("stat-saved-papers", savedResult.value.total_bookmarks ?? papers.length);
    renderSavedPapers(papers);
  } else {
    setDashboardText("stat-saved-papers", "—");
    showDashboardMessage("recent-papers-list", "Bookmarks could not load.", savedResult.reason.message, true);
  }

  if (projectsResult.status === "fulfilled") {
    const projects = projectsResult.value.projects || [];
    setDashboardText("stat-projects", projectsResult.value.total_projects ?? projects.length);
    renderProjects(projects);
  } else {
    setDashboardText("stat-projects", "—");
    showDashboardMessage("projects-list", "Projects could not load.", projectsResult.reason.message, true);
  }

  if (assignmentsResult.status === "fulfilled") {
    const assignments = assignmentsResult.value.assignments || [];
    setDashboardText("stat-assigned-papers", assignmentsResult.value.total_assignments ?? assignments.length);
    renderAssignments(assignments);
    renderReviewProgress(assignments);
  } else {
    setDashboardText("stat-assigned-papers", "—");
    showDashboardMessage("assignments-list", "Assignments could not load.", assignmentsResult.reason.message, true);
    setDashboardText("progress-heading", "Review progress could not load.");
    setDashboardText("progress-description", assignmentsResult.reason.message);
    setDashboardText("progress-percent", "—");
    setDashboardText("count-not-started", "—");
    setDashboardText("count-in-progress", "—");
    setDashboardText("count-completed", "—");
  }

  if (topicsResult.status === "fulfilled") {
    const topics = topicsResult.value.topics || [];
    setDashboardText("stat-topics", topicsResult.value.total_topics ?? topics.length);
    renderResearchTopics(topics);
  } else {
    setDashboardText("stat-topics", "—");
    showDashboardMessage("topics-list", "Research topics could not load.", topicsResult.reason.message, true);
  }
}

/* Show the signed-in user's name and initials in the dashboard. */
async function loadDashboardAccount() {
  try {
    const user = await PaperTrailAPI.get("/users/me");
    const fullName = user.full_name || "PaperTrail member";
    const firstName = fullName.trim().split(/\s+/)[0];
    const initials = fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join("");

    setDashboardText("welcome-heading", `Welcome back, ${firstName}.`);
    setDashboardText("sidebar-name", fullName);
    setDashboardText("sidebar-email", user.email);
    setDashboardText("topbar-name", fullName);
    setDashboardText("account-email", user.email);
    setDashboardText("sidebar-avatar", initials || "P");
    setDashboardText("topbar-avatar", initials || "P");
    PaperTrailProfile.init(user);

    await loadDashboardData();
  } catch (error) {
    /* An invalid or expired token must be removed before sending the user to login. */
    clearDashboardLogin();
    window.location.href = "login.html";
  }
}

/* Display today's date in the top navigation bar. */
const currentDate = dashboardElement("current-date");
if (currentDate) {
  currentDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  }).format(new Date());
}

/* Open and close the sidebar on smaller screens. */
const dashboardBody = document.body;
const menuButton = dashboardElement("pt-menu-button");
const closeButton = dashboardElement("pt-sidebar-close");
const sidebarBackdrop = dashboardElement("pt-sidebar-backdrop");

function closeDashboardSidebar() {
  dashboardBody.classList.remove("pt-sidebar-open");
  menuButton.setAttribute("aria-expanded", "false");
}

menuButton.addEventListener("click", () => {
  const isOpen = dashboardBody.classList.toggle("pt-sidebar-open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

closeButton.addEventListener("click", closeDashboardSidebar);
sidebarBackdrop.addEventListener("click", closeDashboardSidebar);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeDashboardSidebar();
  }
});

/* Sign out by removing the saved token and returning to the public homepage. */
dashboardElement("logout-button").addEventListener("click", () => {
  clearDashboardLogin();
  window.location.href = "index.html";
});

/* Load private dashboard information only after confirming a login token exists. */
if (dashboardToken) {
  loadDashboardAccount();
}
