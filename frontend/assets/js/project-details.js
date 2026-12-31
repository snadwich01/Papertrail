/* Load and manage one collaborative research project. */
const queryParams = new URLSearchParams(window.location.search);
const projectId = Number(queryParams.get("id"));

const detailTitle = document.getElementById("project-detail-title");
const detailDescription = document.getElementById("project-detail-description");
const detailRole = document.getElementById("project-detail-role");
const detailOwner = document.getElementById("project-detail-owner");
const detailStatus = document.getElementById("project-detail-status");
const memberList = document.getElementById("project-member-list");
const memberCount = document.getElementById("project-members-count");
const memberStatus = document.getElementById("project-member-status");
const addMemberForm = document.getElementById("project-add-member-form");
const addMemberButton = document.getElementById("project-add-member-button");
const memberEmailInput = document.getElementById("project-member-email");
const paperList = document.getElementById("project-paper-list");
const paperCount = document.getElementById("project-papers-count");
const paperStatus = document.getElementById("project-paper-status");
const paperSearchForm = document.getElementById("project-paper-search-form");
const paperSearchInput = document.getElementById("project-paper-search-input");
const paperSearchButton = document.getElementById("project-paper-search-button");
const paperSearchStatus = document.getElementById("project-paper-search-status");
const paperSearchResults = document.getElementById("project-paper-search-results");

let currentProject = null;
let currentMembers = [];
let currentPapers = [];

function detailText(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className || "";
  element.textContent = value == null ? "" : String(value);
  return element;
}

function setDetailStatus(element, message, type = "") {
  element.textContent = message;
  element.className = `pt-search-status ${type}`.trim();
}

function detailEmpty(title, description) {
  const empty = document.createElement("div");
  empty.className = "pt-feature-empty-state";
  empty.append(
    detailText("span", "pt-feature-empty-icon", "✳"),
    detailText("h3", "", title),
    detailText("p", "", description)
  );
  return empty;
}

function canManageProject() {
  return currentProject && currentProject.your_role === "owner";
}

async function loadProjectDetails() {
  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new Error(
      "This project link is missing a valid project ID. Return to All projects and open a project again."
    );
  }

  currentProject = await PaperTrailAPI.get(`/projects/${projectId}`);

  activity.remember("project", currentProject.project_name, projectId);
  detailTitle.textContent = currentProject.project_name;
  detailDescription.textContent =
    currentProject.description || "No description has been added to this project yet.";
  detailRole.textContent = currentProject.your_role === "owner" ? "Project owner" : "Project member";
  detailOwner.textContent = `Owner: ${currentProject.owner_name || "Not available"}`;

  const commentsLink = document.getElementById("project-comments-link");
  commentsLink.href = `project-comments.html?project_id=${encodeURIComponent(projectId)}`;

  const assignmentLink = document.getElementById("project-assignments-link");
  assignmentLink.href = `assignments.html?project_id=${encodeURIComponent(projectId)}`;
  assignmentLink.textContent = canManageProject() ? "Manage assignments" : "My assignments";

  if (canManageProject()) {
    addMemberForm.hidden = false;
    paperSearchForm.hidden = false;
  } else {
    addMemberForm.hidden = true;
    paperSearchForm.hidden = true;
  }

  setDetailStatus(detailStatus, "");
}

function formatProjectDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function renderMember(member) {
  const row = document.createElement("article");
  row.className = "pt-project-member-row";

  const avatar = detailText("span", "pt-project-member-avatar", "");
  PaperTrailProfile.paintUser(avatar, member);
  const info = document.createElement("div");
  info.className = "pt-project-member-info";
  info.append(
    detailText("strong", "", member.full_name || "PaperTrail member"),
    detailText(
      "small",
      "",
      member.role === "owner"
        ? "Project owner"
        : `Joined ${formatProjectDate(member.joined_at) || "this project"}`
    )
  );

  const right = document.createElement("div");
  right.className = "pt-project-member-actions";
  right.appendChild(
    detailText(
      "span",
      `pt-role-pill ${member.role === "owner" ? "owner" : ""}`,
      member.role === "owner" ? "Owner" : "Member"
    )
  );

  if (canManageProject() && member.role !== "owner") {
    const remove = detailText("button", "pt-comment-action-button danger", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      if (remove.dataset.confirming === "yes") {
        removeProjectMember(member.user_id, remove);
      } else {
        remove.dataset.confirming = "yes";
        remove.textContent = "Confirm remove";
      }
    });
    right.appendChild(remove);
  }

  row.append(avatar, info, right);
  return row;
}

async function loadMembers() {
  try {
    const result = await PaperTrailAPI.get(`/projects/${projectId}/members`);
    currentMembers = result.members || [];
    memberCount.textContent = `${currentMembers.length} ${currentMembers.length === 1 ? "member" : "members"}`;
    document.getElementById("project-detail-member-count").textContent = currentMembers.length;
    memberList.replaceChildren();

    if (!currentMembers.length) {
      memberList.appendChild(
        detailEmpty("No members found.", "The project owner should appear in the project member list.")
      );
      return;
    }

    currentMembers.forEach((member) => memberList.appendChild(renderMember(member)));
    setDetailStatus(
      memberStatus,
      canManageProject()
        ? "You can add registered users or remove members from this project."
        : "You can view the people collaborating on this project."
    );
  } catch (error) {
    memberCount.textContent = "Unavailable";
    memberList.replaceChildren(detailEmpty("Members could not load.", error.message));
    setDetailStatus(memberStatus, error.message, "error");
  }
}

async function removeProjectMember(memberUserId, button) {
  button.disabled = true;
  button.textContent = "Removing…";

  try {
    const result = await PaperTrailAPI.delete(`/projects/${projectId}/members/${memberUserId}`);
    setDetailStatus(
      memberStatus,
      `Member removed. ${result.deleted_assignments || 0} assignment(s) linked to this member were also removed.`,
      "success"
    );
    await loadMembers();
    await loadProjectProgress();
  } catch (error) {
    setDetailStatus(memberStatus, error.message, "error");
    button.disabled = false;
    button.textContent = "Remove";
    delete button.dataset.confirming;
  }
}

addMemberForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = memberEmailInput.value.trim().toLowerCase();
  if (!email) return;

  addMemberButton.disabled = true;
  addMemberButton.textContent = "Adding…";

  try {
    const result = await PaperTrailAPI.post(`/projects/${projectId}/members`, { email });
    memberEmailInput.value = "";
    setDetailStatus(memberStatus, `${result.full_name} was added to the project.`, "success");
    await loadMembers();
    await loadProjectProgress();
  } catch (error) {
    setDetailStatus(memberStatus, error.message, "error");
  } finally {
    addMemberButton.disabled = false;
    addMemberButton.textContent = "Add member";
  }
});

function renderPaper(paper) {
  const card = document.createElement("article");
  card.className = "pt-project-paper-card";

  const top = document.createElement("div");
  top.className = "pt-project-paper-top";
  top.appendChild(detailText("h3", "pt-project-paper-title", paper.title || "Untitled paper"));

  const meta = document.createElement("p");
  meta.className = "pt-project-paper-meta";
  const parts = [];
  if (paper.publication_year) parts.push(String(paper.publication_year));
  if (paper.publication_type) parts.push(String(paper.publication_type).replace(/-/g, " "));
  if (paper.doi) parts.push(`DOI: ${paper.doi}`);
  meta.textContent = parts.join(" · ") || "Publication details unavailable";

  const actions = document.createElement("div");
  actions.className = "pt-project-paper-actions";

  const comments = document.createElement("a");
  comments.className = "pt-project-open-link";
  comments.href = `project-comments.html?project_id=${encodeURIComponent(projectId)}&paper_id=${encodeURIComponent(paper.paper_id)}`;
  comments.innerHTML = PaperTrailUI.icon("comment") + "Discuss";
  actions.appendChild(comments);

  if (paper.original_link) {
    try {
      const url = new URL(paper.original_link);
      if (url.protocol === "https:" || url.protocol === "http:") {
        const read = document.createElement("a");
        read.href = url.href;
        read.target = "_blank";
        read.rel = "noopener noreferrer";
        read.className = "pt-project-paper-read-link";
        read.textContent = "Read paper";
        actions.appendChild(read);
      }
    } catch {}
  }

  if (canManageProject()) {
    const assign = document.createElement("a");
    assign.href = `assignments.html?project_id=${encodeURIComponent(projectId)}&paper_id=${encodeURIComponent(paper.paper_id)}`;
    assign.innerHTML = PaperTrailUI.icon("assignment") + "Assign";
    actions.append(assign);
    const remove = detailText("button", "pt-comment-action-button danger", "Remove from project");
    remove.type = "button";
    remove.addEventListener("click", () => {
      if (remove.dataset.confirming === "yes") {
        removeProjectPaper(paper.paper_id, remove);
      } else {
        remove.dataset.confirming = "yes";
        remove.textContent = "Confirm remove";
      }
    });
    actions.appendChild(remove);
  }

  card.append(top, meta, actions);
  return card;
}

async function loadPapers() {
  try {
    const result = await PaperTrailAPI.get(`/projects/${projectId}/papers`);
    currentPapers = result.papers || [];
    paperCount.textContent = `${currentPapers.length} ${currentPapers.length === 1 ? "paper" : "papers"}`;
    document.getElementById("project-detail-paper-count").textContent = currentPapers.length;
    paperList.replaceChildren();

    if (!currentPapers.length) {
      paperList.appendChild(
        detailEmpty(
          "No papers in this project yet.",
          canManageProject()
            ? "Search the PaperTrail catalogue above and add a paper to this shared workspace."
            : "The project owner can add academic papers to this shared workspace."
        )
      );
      return;
    }

    currentPapers.forEach((paper) => paperList.appendChild(renderPaper(paper)));
    setDetailStatus(paperStatus, "");
  } catch (error) {
    paperCount.textContent = "Unavailable";
    paperList.replaceChildren(detailEmpty("Project papers could not load.", error.message));
    setDetailStatus(paperStatus, error.message, "error");
  }
}

async function removeProjectPaper(paperId, button) {
  button.disabled = true;
  button.textContent = "Removing…";

  try {
    const result = await PaperTrailAPI.delete(`/projects/${projectId}/papers/${paperId}`);
    setDetailStatus(
      paperStatus,
      `Paper removed from this project. ${result.deleted_assignments || 0} related assignment(s) were also removed.`,
      "success"
    );
    await loadPapers();
    await loadProjectProgress();
  } catch (error) {
    setDetailStatus(paperStatus, error.message, "error");
    button.disabled = false;
    button.textContent = "Remove from project";
    delete button.dataset.confirming;
  }
}

function renderLocalPaperResult(paper) {
  const card = document.createElement("article");
  card.className = "pt-project-search-result";

  const info = document.createElement("div");
  info.className = "pt-project-search-result-info";
  info.appendChild(detailText("strong", "", paper.title || "Untitled paper"));

  const metaParts = [];
  if (paper.publication_year) metaParts.push(String(paper.publication_year));
  if (paper.doi) metaParts.push(`DOI: ${paper.doi}`);
  info.appendChild(detailText("small", "", metaParts.join(" · ") || `Paper ID: ${paper.paper_id}`));

  const add = detailText("button", "pt-comment-action-button primary", "Add to project");
  add.type = "button";
  add.addEventListener("click", async () => {
    add.disabled = true;
    add.textContent = "Adding…";

    try {
      await PaperTrailAPI.post(`/projects/${projectId}/papers`, { paper_id: Number(paper.paper_id) });
      setDetailStatus(paperSearchStatus, `“${paper.title}” was added to this project.`, "success");
      await loadPapers();
      await loadProjectProgress();
      add.textContent = "Added";
    } catch (error) {
      setDetailStatus(paperSearchStatus, error.message, "error");
      add.disabled = false;
      add.textContent = "Add to project";
    }
  });

  card.append(info, add);
  return card;
}

paperSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const query = paperSearchInput.value.trim();
  if (query.length < 2) {
    setDetailStatus(paperSearchStatus, "Enter at least two characters to search.", "error");
    return;
  }

  paperSearchButton.disabled = true;
  paperSearchButton.textContent = "Searching…";
  setDetailStatus(paperSearchStatus, "Searching papers already stored in PaperTrail…");
  paperSearchResults.replaceChildren();

  try {
    const result = await PaperTrailAPI.get(`/papers/local-search?q=${encodeURIComponent(query)}&limit=12`);
    const papers = (result.papers || []).filter(
      (paper) => !currentPapers.some((existing) => Number(existing.paper_id) === Number(paper.paper_id))
    );

    if (!papers.length) {
      paperSearchResults.replaceChildren(
        detailEmpty(
          "No new matching papers.",
          "Try another title, DOI or author. Papers already in this project are hidden from these results."
        )
      );
      setDetailStatus(paperSearchStatus, "No additional matching papers were found.");
    } else {
      papers.forEach((paper) => paperSearchResults.appendChild(renderLocalPaperResult(paper)));
      setDetailStatus(
        paperSearchStatus,
        `${papers.length} matching paper(s) found in the PaperTrail database.`,
        "success"
      );
    }
  } catch (error) {
    setDetailStatus(paperSearchStatus, error.message, "error");
  } finally {
    paperSearchButton.disabled = false;
    paperSearchButton.textContent = "Search papers";
  }
});

async function startProjectDetails() {
  try {
    await loadProjectDetails();
    await Promise.all([loadMembers(), loadPapers(), loadProjectProgress()]);
  } catch (error) {
    detailTitle.textContent = "Project unavailable";
    detailDescription.textContent = error.message;
    setDetailStatus(detailStatus, error.message, "error");
    memberList.replaceChildren(
      detailEmpty("Project could not load.", "Return to All projects and try again.")
    );
    paperList.replaceChildren(
      detailEmpty("Project could not load.", "Return to All projects and try again.")
    );
  }
}

startProjectDetails();

// Switching sections keeps the selected project and any unfinished forms in place.
const sectionButtons = document.querySelectorAll(".pt-section-buttons button");
for (const button of sectionButtons) {
  button.addEventListener("click", () => {
    for (const item of sectionButtons) {
      item.setAttribute("aria-pressed", String(item === button));
      document.getElementById(item.getAttribute("aria-controls")).hidden = item !== button;
    }
  });
}
