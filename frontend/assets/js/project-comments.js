/* This page lets members of a project discuss papers shared with that project. */
const projectSelect = document.getElementById("comment-project-select");
const paperSelect = document.getElementById("comment-paper-select");
const commentStatus = document.getElementById("project-comment-status");
const commentCount = document.getElementById("project-comment-count");
const commentForm = document.getElementById("project-comment-form");
const commentInput = document.getElementById("project-comment-content");
const commentSubmit = document.getElementById("project-comment-submit");
const commentList = document.getElementById("project-comment-list");

let currentComments = [];
let currentUserId = null;
let projectLoadVersion = 0;

/* Create elements using textContent so user-written comments are never interpreted as HTML. */
function createCommentElement(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className || "";
  element.textContent = value == null ? "" : String(value);
  return element;
}

function setCommentStatus(message, type = "") {
  commentStatus.textContent = message;
  commentStatus.className = `pt-search-status ${type}`.trim();
}

function showCommentEmptyState(title, description) {
  const empty = document.createElement("div");
  empty.className = "pt-feature-empty-state";
  empty.append(
    createCommentElement("span", "pt-feature-empty-icon", "✎"),
    createCommentElement("h3", "", title),
    createCommentElement("p", "", description)
  );
  commentList.replaceChildren(empty);
}

function formatCommentDate(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function addSelectPlaceholder(select, label) {
  select.replaceChildren();
  const option = document.createElement("option");
  option.value = "";
  option.textContent = label;
  select.appendChild(option);
}

/* Load the logged-in user's ID so the page can show edit/delete controls only on their comments. */
async function loadCurrentUserId() {
  const user = await PaperTrailAPI.get("/users/me");
  currentUserId = Number(user.user_id);
}

/* Load projects where this account is the owner or a registered member. */
async function loadCommentProjects() {
  try {
    const result = await PaperTrailAPI.get("/projects/");
    const projects = result.projects || [];

    addSelectPlaceholder(
      projectSelect,
      projects.length ? "Choose a research project…" : "No projects found"
    );

    projects.forEach((project) => {
      const option = document.createElement("option");
      option.value = project.project_id;
      option.textContent = project.project_name;
      projectSelect.appendChild(option);
    });

    if (!projects.length) {
      setCommentStatus("You do not belong to a project yet. Create a project or ask an owner to add you.", "error");
      showCommentEmptyState(
        "No research projects yet.",
        "Once you belong to a project, its shared papers and discussions will appear here."
      );
      return;
    }

    setCommentStatus("Choose a project to see the papers shared with its members.");
  } catch (error) {
    addSelectPlaceholder(projectSelect, "Could not load projects");
    setCommentStatus(error.message, "error");
    showCommentEmptyState("Projects could not load.", "Check that FastAPI is running, then refresh the page.");
  }
}

/* Load papers that the selected project owner has added to this project. */
async function loadProjectPapers() {
  const thisLoad = ++projectLoadVersion;
  const projectId = projectSelect.value;

  addSelectPlaceholder(paperSelect, projectId ? "Loading project papers…" : "Choose a project first");
  paperSelect.disabled = true;
  commentInput.disabled = true;
  commentSubmit.disabled = true;
  commentCount.textContent = "Choose a paper";
  currentComments = [];

  if (!projectId) {
    setCommentStatus("Choose a project to continue.");
    showCommentEmptyState("Choose a project and paper.", "Comments for that shared paper will appear here.");
    return;
  }

  try {
    const result = await PaperTrailAPI.get(`/projects/${encodeURIComponent(projectId)}/papers`);
    if (thisLoad !== projectLoadVersion) return;

    const papers = result.papers || [];
    addSelectPlaceholder(
      paperSelect,
      papers.length ? "Choose a paper…" : "No papers in this project"
    );

    papers.forEach((paper) => {
      const option = document.createElement("option");
      option.value = paper.paper_id;
      option.textContent = paper.title;
      paperSelect.appendChild(option);
    });

    if (!papers.length) {
      setCommentStatus("This project does not have any papers yet. The project owner needs to add a paper first.", "error");
      showCommentEmptyState("No shared papers yet.", "Add an academic paper to this project before starting a discussion.");
      return;
    }

    paperSelect.disabled = false;
    setCommentStatus("Now choose a paper to read or add project comments.");
    showCommentEmptyState("Choose a paper.", "The discussion for your selected paper will appear here.");
  } catch (error) {
    if (thisLoad !== projectLoadVersion) return;
    setCommentStatus(error.message, "error");
    showCommentEmptyState("Project papers could not load.", "Check your project access and try again.");
  }
}

/* Build one comment card. Only its author receives edit and delete controls. */
function createProjectCommentCard(comment) {
  const card = document.createElement("article");
  card.className = "pt-project-comment-card";

  const header = document.createElement("div");
  header.className = "pt-project-comment-header";

  const authorBlock = document.createElement("div");
  authorBlock.className = "pt-project-comment-author";

  const initials = (comment.full_name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join("");

  authorBlock.appendChild(createCommentElement("span", "pt-project-comment-avatar", initials || "U"));

  const authorDetails = document.createElement("div");
  authorDetails.appendChild(createCommentElement("strong", "", comment.full_name || "PaperTrail member"));
  authorDetails.appendChild(createCommentElement("small", "", formatCommentDate(comment.created_at)));
  authorBlock.appendChild(authorDetails);
  header.appendChild(authorBlock);

  const content = createCommentElement("p", "pt-project-comment-content", comment.comment_content);
  card.append(header, content);

  if (Number(comment.user_id) === currentUserId) {
    const actions = document.createElement("div");
    actions.className = "pt-project-comment-actions";

    const editButton = createCommentElement("button", "pt-comment-action-button", "Edit");
    editButton.type = "button";
    editButton.addEventListener("click", () => startCommentEdit(card, comment));
    actions.appendChild(editButton);

    const deleteButton = createCommentElement("button", "pt-comment-action-button danger", "Delete");
    deleteButton.type = "button";
    deleteButton.addEventListener("click", () => {
      if (deleteButton.dataset.confirming === "yes") {
        deleteProjectComment(comment.comment_id, deleteButton);
        return;
      }

      deleteButton.dataset.confirming = "yes";
      deleteButton.textContent = "Confirm delete";
      const cancelButton = createCommentElement("button", "pt-comment-action-button", "Cancel");
      cancelButton.type = "button";
      cancelButton.addEventListener("click", () => renderProjectComments(currentComments));
      actions.appendChild(cancelButton);
    });
    actions.appendChild(deleteButton);

    card.appendChild(actions);
  }

  return card;
}

/* Show the current comments in chronological order. */
function renderProjectComments(comments) {
  commentList.replaceChildren();
  commentCount.textContent = `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`;

  if (!comments.length) {
    showCommentEmptyState(
      "Start the discussion.",
      "No one has commented on this paper in this project yet. Share the first thought."
    );
    return;
  }

  comments.forEach((comment) => {
    commentList.appendChild(createProjectCommentCard(comment));
  });
}

/* Load comments for the selected project and paper. */
async function loadProjectComments() {
  const projectId = projectSelect.value;
  const paperId = paperSelect.value;

  if (!projectId || !paperId) {
    commentInput.disabled = true;
    commentSubmit.disabled = true;
    currentComments = [];
    commentCount.textContent = "Choose a paper";
    showCommentEmptyState("Choose a paper.", "Select a project and one of its papers to open the discussion.");
    return;
  }

  commentInput.disabled = false;
  commentSubmit.disabled = false;
  commentCount.textContent = "Loading…";
  showCommentEmptyState("Loading comments…", "Fetching the project discussion.");

  try {
    const result = await PaperTrailAPI.get(
      `/project-comments/${encodeURIComponent(projectId)}/${encodeURIComponent(paperId)}`
    );
    currentComments = result.comments || [];
    renderProjectComments(currentComments);
    setCommentStatus("You are viewing comments shared with members of this project.");
  } catch (error) {
    currentComments = [];
    commentCount.textContent = "Unavailable";
    showCommentEmptyState("Comments could not load.", error.message);
    setCommentStatus(error.message, "error");
  }
}

/* Add a new comment to the selected project paper. */
commentForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const projectId = projectSelect.value;
  const paperId = paperSelect.value;
  const commentContent = commentInput.value.trim();

  if (!projectId || !paperId || !commentContent) {
    setCommentStatus("Choose a project and paper, then write a comment.", "error");
    return;
  }

  commentSubmit.disabled = true;
  commentSubmit.textContent = "Posting…";

  try {
    await PaperTrailAPI.post(
      `/project-comments/${encodeURIComponent(projectId)}/${encodeURIComponent(paperId)}`,
      { comment_content: commentContent }
    );

    commentInput.value = "";
    await loadProjectComments();
    setCommentStatus("Your comment has been posted.", "success");
  } catch (error) {
    setCommentStatus(error.message, "error");
  } finally {
    commentSubmit.disabled = false;
    commentSubmit.textContent = "Post comment";
  }
});

/* Replace a comment with an editor when its author clicks Edit. */
function startCommentEdit(card, comment) {
  const editor = document.createElement("div");
  editor.className = "pt-project-comment-editor";

  const textarea = document.createElement("textarea");
  textarea.rows = 4;
  textarea.maxLength = 5000;
  textarea.value = comment.comment_content;
  textarea.setAttribute("aria-label", "Edit your project comment");

  const actions = document.createElement("div");
  actions.className = "pt-project-comment-actions";

  const saveButton = createCommentElement("button", "pt-comment-action-button primary", "Save changes");
  saveButton.type = "button";
  saveButton.addEventListener("click", async () => {
    const updatedContent = textarea.value.trim();

    if (!updatedContent) {
      setCommentStatus("Comment cannot be empty.", "error");
      textarea.focus();
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving…";

    try {
      await PaperTrailAPI.put(`/project-comments/${comment.comment_id}`, {
        comment_content: updatedContent
      });
      await loadProjectComments();
      setCommentStatus("Your comment has been updated.", "success");
    } catch (error) {
      setCommentStatus(error.message, "error");
      saveButton.disabled = false;
      saveButton.textContent = "Save changes";
    }
  });

  const cancelButton = createCommentElement("button", "pt-comment-action-button", "Cancel");
  cancelButton.type = "button";
  cancelButton.addEventListener("click", () => renderProjectComments(currentComments));

  actions.append(saveButton, cancelButton);
  editor.append(textarea, actions);
  card.replaceChildren(editor);
  textarea.focus();
}

/* Delete only the current user's comment after the inline confirmation. */
async function deleteProjectComment(commentId, button) {
  button.disabled = true;
  button.textContent = "Deleting…";

  try {
    await PaperTrailAPI.delete(`/project-comments/${commentId}`);
    await loadProjectComments();
    setCommentStatus("Your comment has been deleted.", "success");
  } catch (error) {
    setCommentStatus(error.message, "error");
    button.disabled = false;
    button.textContent = "Delete";
    delete button.dataset.confirming;
  }
}

/* Changing projects loads that project's papers; changing papers loads its comments. */
projectSelect.addEventListener("change", loadProjectPapers);
paperSelect.addEventListener("change", loadProjectComments);

/* Start by verifying the account, then loading its projects. */
async function startProjectCommentsPage() {
  try {
    await loadCurrentUserId();
    await loadCommentProjects();

    // If a user opened comments from a project paper, preselect that project and paper.
    const params = new URLSearchParams(window.location.search);
    const requestedProjectId = params.get("project_id");
    const requestedPaperId = params.get("paper_id");

    if (requestedProjectId) {
      const matchingProject = Array.from(projectSelect.options)
        .find(option => option.value === requestedProjectId);

      if (matchingProject) {
        projectSelect.value = requestedProjectId;
        await loadProjectPapers();

        if (requestedPaperId) {
          const matchingPaper = Array.from(paperSelect.options)
            .find(option => option.value === requestedPaperId);

          if (matchingPaper) {
            paperSelect.value = requestedPaperId;
            await loadProjectComments();
          }
        }
      }
    }
  } catch (error) {
    setCommentStatus(error.message, "error");
    showCommentEmptyState("Your account could not be verified.", "Please sign in again and reopen Project comments.");
  }
}

startProjectCommentsPage();
