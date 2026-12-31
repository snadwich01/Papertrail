/* Connect personal review progress and owner assignment management to FastAPI. */
const byId = (id) => document.getElementById(id);
const projectPicker = byId("assign-project");
const paperPicker = byId("assign-paper");
const memberPicker = byId("assign-member");
const assignForm = byId("assign-form");
const assignSubmit = byId("assign-submit");
const states = ["not started", "in progress", "completed"];
const labels = ["Not Started", "In Progress", "Completed"];
let ownProjects = [];
let teamAssignments = [];
let myAssignments = [];
let myLoading = false;
let pendingUpdates = 0;
let teamBusy = false;
const requestedProject = new URLSearchParams(location.search).get("project_id");

// Display safe text, including names and titles returned by the database.
function assignmentText(tag, value, className = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  node.className = className;
  return node;
}
function assignmentMessage(id, value, error = false) {
  const node = byId(id);
  node.textContent = value;
  node.className = `pt-search-status ${error ? "error" : ""}`;
}
function fillPicker(select, label, items, idKey, titleKey) {
  select.replaceChildren(new Option(label, ""));
  for (const item of items) select.add(new Option(item[titleKey], item[idKey]));
}
function statusLabel(value) {
  return labels[states.indexOf(value)] || value;
}

// Show the member's own assignments with a status dropdown and notes shortcut.
function renderMyAssignments() {
  byId("my-total").textContent = myAssignments.length;
  byId("my-in-progress").textContent = myAssignments.filter((item) => item.status === "in progress").length;
  byId("my-completed").textContent = myAssignments.filter((item) => item.status === "completed").length;
  const list = byId("my-list");
  list.replaceChildren();
  const filter = byId("status-filter").value;
  const scope = byId("my-project");
  const selected = new URLSearchParams(location.search).get("review_project");
  const options = new Map(myAssignments.map((item) => [item.project_id, item.project_name]));
  scope.replaceChildren(new Option("All projects", ""));
  for (const [id, name] of options) scope.add(new Option(name, id));
  scope.hidden = options.size < 2;
  if (options.has(Number(selected))) scope.value = selected;
  const visible = myAssignments.filter((item) => {
    if (scope.value && String(item.project_id) !== scope.value) return false;
    if (filter === "open") return item.status !== "completed";
    return !filter || item.status === filter;
  });
  for (const item of visible) {
    const row = assignmentText("article", "", "pt-stage7-row");
    row.id = `assignment-${item.assignment_id}`;
    const info = document.createElement("div");
    info.append(assignmentText("h3", item.title), assignmentText("p", item.project_name));
    const noteLink = assignmentText("a", "Open personal note →");
    noteLink.href = `personal-notes.html?paper_id=${encodeURIComponent(item.paper_id)}`;
    info.append(noteLink);
    const select = document.createElement("select");
    select.className = "form-select";
    select.setAttribute("aria-label", `Review status for ${item.title}`);
    states.forEach((value, i) => select.add(new Option(labels[i], value)));
    select.value = item.status;
    // Send the exact lowercase status expected by the backend, not the display label.
    select.addEventListener("change", async () => {
      const previous = item.status;
      select.disabled = true;
      pendingUpdates++;
      byId("my-project").disabled = true;
      byId("status-filter").disabled = true;
      byId("refresh-my").disabled = true;
      try {
        const result = await PaperTrailAPI.put(`/assignments/${item.assignment_id}/status`, {
          status: select.value
        });
        item.status = result.status;

        byId("my-in-progress").textContent = myAssignments.filter((a) => a.status === "in progress").length;
        byId("my-completed").textContent = myAssignments.filter((a) => a.status === "completed").length;
        assignmentMessage("my-status", "Review status saved.");
        if (!teamBusy && Number(projectPicker.value) === Number(item.project_id)) await loadTeamProgress();
      } catch (error) {
        select.value = previous;
        assignmentMessage("my-status", error.message, true);
      } finally {
        select.disabled = false;
        pendingUpdates--;
        if (pendingUpdates === 0) {
          byId("my-project").disabled = false;
          byId("status-filter").disabled = false;
          if (filter) {
            const message = byId("my-status").textContent;
            const failed = byId("my-status").classList.contains("error");
            renderMyAssignments();
            assignmentMessage("my-status", message, failed);
          }
        }
        byId("refresh-my").disabled = pendingUpdates > 0;
      }
    });
    row.append(info, select);
    list.append(row);
  }
  if (!visible.length && myAssignments.length)
    list.append(assignmentText("p", "No reviews match this status.", "pt-search-status"));
  assignmentMessage(
    "my-status",
    myAssignments.length ? "Status changes save automatically." : "No papers assigned to you yet."
  );
}

// Reload only this account's personal review queue.
async function loadMyAssignments() {
  if (myLoading || pendingUpdates) return;
  myLoading = true;
  byId("refresh-my").disabled = true;
  try {
    const result = await PaperTrailAPI.get("/assignments/my");
    myAssignments = result.assignments;
    renderMyAssignments();
  } catch (error) {
    assignmentMessage("my-status", error.message, true);
  } finally {
    myLoading = false;
    byId("refresh-my").disabled = pendingUpdates > 0;
  }
}

// Calculate progress from real assignment statuses and show each member's review rows.
function renderTeamProgress() {
  const total = teamAssignments.length;
  const completed = teamAssignments.filter((item) => item.status === "completed").length;
  const inProgress = teamAssignments.filter((item) => item.status === "in progress").length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  byId("team-percent").textContent = `${percent}%`;
  byId("team-summary").textContent =
    `${completed} of ${total} reviews completed · ${inProgress} in progress · ${total - completed - inProgress} not started`;
  byId("team-progress").setAttribute("aria-label", byId("team-summary").textContent);
  const first = total ? (completed / total) * 100 : 0;
  const second = total ? ((completed + inProgress) / total) * 100 : 0;
  byId("team-ring").style.background =
    `conic-gradient(var(--pt-sage) 0% ${first}%, var(--pt-terracotta) ${first}% ${second}%, #e7d6c5 ${second}% 100%)`;
  const list = byId("team-list");
  list.replaceChildren();
  if (!total) list.append(assignmentText("p", "No assignments in this project yet.", "pt-search-status"));
  for (const item of teamAssignments) {
    const row = assignmentText("article", "", "pt-stage7-row");
    const info = document.createElement("div");
    info.append(assignmentText("h3", item.title), assignmentText("p", `Assigned to ${item.member_name}`));
    row.append(
      info,
      assignmentText("span", statusLabel(item.status), `pt-status-pill ${item.status.replace(/ /g, "-")}`)
    );
    list.append(row);
  }
}

// Only owner projects are offered; the backend independently checks ownership.
function lockTeam(busy) {
  teamBusy = busy;
  projectPicker.disabled = busy || !ownProjects.length;
  paperPicker.disabled = busy;
  memberPicker.disabled = busy;
  assignSubmit.disabled = busy || !paperPicker.value || !memberPicker.value;
  byId("refresh-team").disabled = busy;
}
async function fetchTeamProgress() {
  const result = await PaperTrailAPI.get(`/assignments/projects/${projectPicker.value}`);
  teamAssignments = result.assignments;
  renderTeamProgress();
  byId("team-panel").hidden = false;
}
async function loadTeamProgress() {
  if (teamBusy || !projectPicker.value) return;
  lockTeam(true);
  try {
    await fetchTeamProgress();
    assignmentMessage("owner-status", "Team progress refreshed.");
  } catch (error) {
    assignmentMessage("owner-status", error.message, true);
  } finally {
    lockTeam(false);
  }
}

// Load only papers and members already connected to the selected project.
async function chooseAssignmentProject() {
  assignForm.hidden = true;
  byId("team-panel").hidden = true;
  fillPicker(paperPicker, "Choose a paper", [], "paper_id", "title");
  fillPicker(memberPicker, "Choose a member", [], "user_id", "full_name");
  if (!projectPicker.value) {
    assignmentMessage("owner-status", "Choose a project to manage its assignments.");
    return;
  }
  lockTeam(true);
  try {
    const id = projectPicker.value;
    const [papers, members] = await Promise.all([
      PaperTrailAPI.get(`/projects/${id}/papers`),
      PaperTrailAPI.get(`/projects/${id}/members`)
    ]);
    fillPicker(paperPicker, "Choose a paper", papers.papers, "paper_id", "title");
    fillPicker(memberPicker, "Choose a member", members.members, "user_id", "full_name");
    const requestedPaper = new URLSearchParams(location.search).get("paper_id");
    if (id === requestedProject && papers.papers.some((p) => String(p.paper_id) === requestedPaper)) {
      paperPicker.value = requestedPaper;
    }
    assignForm.hidden = false;
    await fetchTeamProgress();
    assignmentMessage(
      "owner-status",
      papers.papers.length
        ? "Choose a project paper and a member to assign it."
        : "Add a paper to this project from the Projects page first."
    );
  } catch (error) {
    assignmentMessage("owner-status", error.message, true);
  } finally {
    lockTeam(false);
  }
}
projectPicker.addEventListener("change", chooseAssignmentProject);
paperPicker.addEventListener("change", () => lockTeam(false));
memberPicker.addEventListener("change", () => lockTeam(false));
byId("refresh-team").addEventListener("click", loadTeamProgress);
byId("refresh-my").addEventListener("click", loadMyAssignments);

// Insert the assignment through the existing endpoint, then refresh real counts.
assignForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (teamBusy || assignSubmit.disabled || !projectPicker.value) return;
  lockTeam(true);
  try {
    await PaperTrailAPI.post("/assignments/", {
      project_id: Number(projectPicker.value),
      paper_id: Number(paperPicker.value),
      assigned_to: Number(memberPicker.value)
    });
    await fetchTeamProgress();
    assignmentMessage("owner-status", "Paper assigned successfully.");
    await loadMyAssignments();
  } catch (error) {
    assignmentMessage("owner-status", error.message, true);
  } finally {
    lockTeam(false);
  }
});

// Verify the account, load their queue, and offer owner controls only if applicable.
async function startAssignments() {
  if (!(await featureAccountReady)) return;
  await loadMyAssignments();
  PaperTrailUI.revealLinkedRow();
  try {
    const result = await PaperTrailAPI.get("/projects/");
    ownProjects = result.projects.filter((project) => project.your_role === "owner");
    if (!ownProjects.length) return;
    byId("owner-panel").hidden = false;
    byId("owner-link").hidden = false;
    if (ownProjects.some((p) => String(p.project_id) === requestedProject)) {
      byId("owner-panel").scrollIntoView({ block: "start" });
    }
    fillPicker(projectPicker, "Choose a project", ownProjects, "project_id", "project_name");
    projectPicker.disabled = false;
    if (requestedProject && ownProjects.some((p) => String(p.project_id) === requestedProject))
      projectPicker.value = requestedProject;
    else if (ownProjects.length === 1) projectPicker.value = String(ownProjects[0].project_id);
    await chooseAssignmentProject();
  } catch (error) {
    assignmentMessage("owner-unavailable", "Owner tools could not load: " + error.message, true);
  }
}
// Preserve the filter chosen on the Overview page.
const statusFilter = byId("status-filter");
const startingStatus = new URLSearchParams(location.search).get("status");
if (["open", ...states].includes(startingStatus)) statusFilter.value = startingStatus;
statusFilter.addEventListener("change", () => {
  const url = new URL(location.href);
  if (statusFilter.value) url.searchParams.set("status", statusFilter.value);
  else url.searchParams.delete("status");
  const scope = byId("my-project").value;
  if (scope) url.searchParams.set("review_project", scope);
  else url.searchParams.delete("review_project");
  history.replaceState(null, "", url);
  renderMyAssignments();
});
byId("my-project").onchange = () => statusFilter.dispatchEvent(new Event("change"));
startAssignments();
