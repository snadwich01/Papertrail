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

  const icon = PaperTrailUI.iconBox("project", "clay");
  const role = projectText(
    "span",
    `pt-role-pill ${project.your_role === "owner" ? "owner" : ""}`,
    project.your_role === "owner" ? "Owner" : "Member"
  );
  cardTop.append(icon, role);

  const title = projectText("h3", "pt-project-card-title", project.project_name);
  const description = projectText("p", "pt-project-card-description", project.description || "");

  const meta = document.createElement("div");
  meta.className = "pt-project-card-meta";
  meta.appendChild(projectText("span", "", `Owner: ${project.owner_name || "Not available"}`));

  const open = document.createElement("a");
  open.className = "pt-project-open-link";
  open.href = `project-details.html?id=${encodeURIComponent(project.project_id)}`;
  open.textContent = "Open project →";

  const summary = projectText("div", "team-summary", "Loading progress…");
  summary.dataset.project = project.project_id;
  card.append(cardTop, title, description, summary, meta, open);
  projectCards.observe(summary);
  return card;
}

// Filter the loaded list locally, including long project descriptions.
let collection = [];
const listFilter = document.getElementById("list-filter");
function displayCollection() {
  if (projectListStatus.classList.contains("error")) return;
  const query = listFilter.value.toLowerCase().trim();
  const matches = collection.filter((item) =>
    [item.project_name, item.description, item.owner_name].join(" ").toLowerCase().includes(query)
  );
  projectListCount.textContent = `${matches.length} ${matches.length === 1 ? "project" : "projects"}`;
  projectCards.disconnect();
  projectList.replaceChildren();
  projectStatus(projectListStatus, "");
  if (!matches.length) {
    projectList.appendChild(
      projectEmptyState(
        collection.length ? "No matching projects" : "No projects yet",
        collection.length
          ? "Try another search or clear the filter."
          : "Choose New project to create your first project."
      )
    );
  }
  for (const item of matches) projectList.appendChild(renderProjectCard(item));
}
listFilter.addEventListener("input", displayCollection);

async function loadProjects() {
  projectStatus(projectListStatus, "Loading your projects…");

  try {
    const result = await PaperTrailAPI.get("/projects/");
    const projects = result.projects || [];
    const owned = projects.filter((project) => project.your_role === "owner").length;
    const joined = projects.length - owned;

    document.getElementById("project-total-count").textContent = result.total_projects ?? projects.length;
    document.getElementById("project-owned-count").textContent = owned;
    document.getElementById("project-member-count").textContent = joined;
    collection = projects;
    displayCollection();
  } catch (error) {
    projectListCount.textContent = "Unavailable";
    projectList.replaceChildren(projectEmptyState("We couldn't load your projects.", error.message));
    projectStatus(projectListStatus, error.message, "error");
  }
}

projectCreateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (projectCreateButton.disabled) return;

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
    document.getElementById("create-dialog").close();
    projectStatus(projectCreateStatus, "");
    document.getElementById("creation-message").textContent = `Created “${created.project_name}”.`;
    listFilter.value = "";
    await loadProjects();
  } catch (error) {
    projectStatus(projectCreateStatus, error.message, "error");
  } finally {
    projectCreateButton.disabled = false;
    projectCreateButton.textContent = "Create project";
  }
});

// Lazy load visible team summaries once per page, including after filtering.
const summaries = new Map();
const memberLists = new Map();

// The progress response only has names. Load photos for visible teams, once per project.
async function showFaces(people, id, members) {
  const visible = members.slice(0, 3);
  const faces = visible.map((member) => {
    const face = projectText("span", "", "");
    face.title = member.full_name;
    face.setAttribute("role", "img");
    face.setAttribute("aria-label", member.full_name);
    PaperTrailProfile.paintUser(face, member);
    people.append(face);
    return face;
  });
  if (members.length > 3) people.append(projectText("span", "", "+" + (members.length - 3)));
  const me = await featureAccountReady;
  if (!visible.some((m) => m.user_id !== me?.user_id && m.profile_picture === undefined)) return;
  try {
    if (!memberLists.has(id)) memberLists.set(id, PaperTrailAPI.get("/projects/" + id + "/members"));
    const result = await memberLists.get(id);
    const byId = new Map(result.members.map((m) => [m.user_id, m]));
    visible.forEach((m, index) => {
      if (byId.has(m.user_id)) PaperTrailProfile.paintUser(faces[index], byId.get(m.user_id));
    });
  } catch {
    memberLists.delete(id); // Initials and progress remain usable.
  }
}
const projectCards = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      projectCards.unobserve(target);
      const id = target.dataset.project;
      if (!summaries.has(id)) summaries.set(id, PaperTrailAPI.get("/progress/" + id));
      summaries
        .get(id)
        .then((data) => {
          const label = data.total
            ? data.completed + " of " + data.total + " reviews complete"
            : "No assignments yet";
          const bar = document.createElement("progress");
          bar.max = data.total || 1;
          bar.value = data.completed;
          bar.setAttribute("aria-label", label);
          const people = projectText("div", "team-faces", "");
          showFaces(people, id, data.members);
          target.replaceChildren(projectText("span", "", label), people, bar);
        })
        .catch(() => {
          summaries.delete(id);
          target.textContent = "Progress unavailable";
        });
    }
  },
  { rootMargin: "140px" }
);

loadProjects();
