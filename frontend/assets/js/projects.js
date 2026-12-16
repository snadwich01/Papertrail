/* Load and manage the signed-in user's collaborative research projects. */
const projectCreateForm = document.getElementById("project-create-form");
const projectNameInput = document.getElementById("project-name");
const projectDescriptionInput = document.getElementById("project-description");
const projectCreateButton = document.getElementById("project-create-button");
const projectCreateStatus = document.getElementById("project-create-status");
const projectListStatus = document.getElementById("project-list-status");
const projectList = document.getElementById("project-list");
const projectListCount = document.getElementById("project-list-count");

function projectText(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className || "";
  element.textContent = value == null ? "" : String(value);
  return element;
}

function projectStatus(element, message, type = "") {
  element.textContent = message;
  element.className = `pt-search-status ${type}`.trim();
}

function projectEmptyState(title, description) {
  const empty = document.createElement("div");
  empty.className = "pt-feature-empty-state";
  empty.append(
    projectText("span", "pt-feature-empty-icon", "⌂"),
    projectText("h3", "", title),
    projectText("p", "", description)
  );
  return empty;
}

function renderProjectCard(project) {
  const card = document.createElement("article");
  card.className = "pt-project-card";

  const cardTop = document.createElement("div");
  cardTop.className = "pt-project-card-top";

  const icon = projectText("span", "pt-project-card-icon", "⌂");
  const role = projectText(
    "span",
    `pt-role-pill ${project.your_role === "owner" ? "owner" : ""}`,
    project.your_role === "owner" ? "Owner" : "Member"
  );
  cardTop.append(icon, role);

  const title = projectText("h3", "pt-project-card-title", project.project_name);
  const description = projectText(
    "p",
    "pt-project-card-description",
    project.description || "No description has been added yet."
  );

  const meta = document.createElement("div");
  meta.className = "pt-project-card-meta";
  meta.appendChild(projectText("span", "", `Owner: ${project.owner_name || "Not available"}`));

  const open = document.createElement("a");
  open.className = "pt-project-open-link";
  open.href = `project-details.html?id=${encodeURIComponent(project.project_id)}`;
  open.textContent = "Open project →";

  card.append(cardTop, title, description, meta, open);
  return card;
}

async function loadProjects() {
  projectStatus(projectListStatus, "Loading your projects…");

  try {
    const result = await PaperTrailAPI.get("/projects/");
    const projects = result.projects || [];
    const owned = projects.filter(project => project.your_role === "owner").length;
    const joined = projects.length - owned;

    document.getElementById("project-total-count").textContent = result.total_projects ?? projects.length;
    document.getElementById("project-owned-count").textContent = owned;
    document.getElementById("project-member-count").textContent = joined;
    projectListCount.textContent = `${projects.length} ${projects.length === 1 ? "project" : "projects"}`;

    projectList.replaceChildren();

    if (!projects.length) {
      projectList.appendChild(projectEmptyState(
        "Your first research project starts here.",
        "Create a project above, or ask another project owner to add you as a member."
      ));
      projectStatus(projectListStatus, "No projects yet. Create one to get started.");
      return;
    }

    projects.forEach(project => projectList.appendChild(renderProjectCard(project)));
    projectStatus(projectListStatus, "Your projects are up to date.", "success");
  } catch (error) {
    projectListCount.textContent = "Unavailable";
    projectList.replaceChildren(projectEmptyState(
      "We couldn't load your projects.",
      error.message
    ));
    projectStatus(projectListStatus, error.message, "error");
  }
}

projectCreateForm.addEventListener("submit", async event => {
  event.preventDefault();

  const projectName = projectNameInput.value.trim();
  const description = projectDescriptionInput.value.trim();

  if (!projectName) {
    projectStatus(projectCreateStatus, "Please enter a project name.", "error");
    projectNameInput.focus();
    return;
  }

  projectCreateButton.disabled = true;
  projectCreateButton.textContent = "Creating…";

  try {
    const created = await PaperTrailAPI.post("/projects/", {
      project_name: projectName,
      description: description || null
    });

    projectCreateForm.reset();
    projectStatus(projectCreateStatus, `“${created.project_name}” was created. You are its owner and first member.`, "success");
    await loadProjects();
  } catch (error) {
    projectStatus(projectCreateStatus, error.message, "error");
  } finally {
    projectCreateButton.disabled = false;
    projectCreateButton.textContent = "Create project";
  }
});

loadProjects();
