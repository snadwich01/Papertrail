const noteEl = (id) => document.getElementById(id);
const picker = noteEl("note-paper");
const findNote = noteEl("note-filter");
const addBookmark = noteEl("note-bookmark");
const panel = noteEl("note-panel");
const pickerInfo = noteEl("note-picker-status");
const editor = noteEditor({
  area: noteEl("note-content"),
  save: noteEl("note-save"),
  status: noteEl("note-status"),
  remove: noteEl("note-delete"),
  count: noteEl("note-length")
});
let papers = [],
  selected = null;
function filterPapers() {
  const q = findNote.value.trim().toLowerCase();
  const matches = papers.filter((p) => [p.title, p.doi, ...p.projects].join(" ").toLowerCase().includes(q));
  picker.replaceChildren();
  for (const paper of matches) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.id = paper.paper_id;
    button.setAttribute("aria-pressed", String(selected === paper));
    button.setAttribute("aria-controls", "note-panel");
    const title = document.createElement("span");
    title.textContent = paper.title;
    const meta = document.createElement("small");
    meta.textContent = [paper.bookmarked ? "Saved" : "Assigned", paper.publication_year, ...paper.projects]
      .filter(Boolean)
      .join(" · ");
    button.append(title, meta);
    button.onclick = () => choosePaper(paper, true);
    picker.append(button);
  }
  if (!matches.length) {
    pickerInfo.textContent = q
      ? "No matches. Try another title, DOI or project."
      : "Bookmark a paper to start writing.";
    return;
  }
  const unit = q ? (matches.length === 1 ? "match" : "matches") : matches.length === 1 ? "paper" : "papers";
  pickerInfo.textContent = matches.length + " " + unit + " · Select a title to open it";
}
function showTools() {
  const tools = noteEl("note-cite");
  tools.replaceChildren();
  addBookmark.hidden = selected.bookmarked;
  if (!selected.bookmarked) return;
  const cite = citationButton(selected);
  cite.className = "pt-secondary-button";
  cite.setAttribute("aria-haspopup", "dialog");
  cite.insertAdjacentHTML("afterbegin", PaperTrailUI.icon("quote"));
  tools.append(cite);
}
function choosePaper(paper, fromList = false) {
  if (addBookmark.disabled) return;
  if (paper !== selected) {
    if (!editor.mayLeave()) return;
    selected = paper;
    for (const row of picker.children)
      row.setAttribute("aria-pressed", String(row.dataset.id === String(paper.paper_id)));
    panel.hidden = false;
    noteEl("note-empty").hidden = true;
    noteEl("note-title").textContent = paper.title;
    noteEl("note-meta").textContent = [paper.publication_year, paper.doi, ...paper.projects]
      .filter(Boolean)
      .join(" · ");
    showTools();
    const url = new URL(location.href);
    url.searchParams.set("paper_id", paper.paper_id);
    history.replaceState(null, "", url.pathname + url.search);
    activity.remember("paper", paper.title, paper.paper_id);
    editor.load(paper, paper.bookmarked);
  }
  if (fromList && matchMedia("(max-width: 800px)").matches) {
    panel.scrollIntoView({ block: "start" });
    noteEl("note-title").focus({ preventScroll: true });
  }
}
addBookmark.onclick = async () => {
  if (!selected || !editor.mayLeave()) return;
  addBookmark.disabled = true;
  try {
    await PaperTrailAPI.post("/papers/" + selected.paper_id + "/bookmark");
    selected.bookmarked = true;
    showTools();
    filterPapers();
    await editor.load(selected);
    notifyUser("Paper bookmarked");
  } catch (error) {
    notifyUser(error.message);
  } finally {
    addBookmark.disabled = false;
  }
};
noteEl("note-form").onsubmit = (event) => {
  event.preventDefault();
  editor.write();
};
findNote.oninput = () => {
  filterPapers();
  picker.scrollTop = 0;
};
findNote.onkeydown = (event) => {
  if (event.key === "Enter" && picker.childElementCount === 1) picker.firstElementChild.click();
  if (event.key === "ArrowDown") {
    event.preventDefault();
    picker.firstElementChild?.focus();
  }
};
featureAccountReady.then(async (user) => {
  if (!user) return;
  const [bookmarks, assigned] = await Promise.allSettled([
    PaperTrailAPI.get("/papers/bookmarks"),
    PaperTrailAPI.get("/assignments/my")
  ]);
  if (bookmarks.status === "rejected") {
    pickerInfo.textContent = bookmarks.reason.message;
    return;
  }
  const byPaper = new Map(
    bookmarks.value.papers.map((p) => [p.paper_id, { ...p, bookmarked: true, projects: [] }])
  );
  for (const item of assigned.value?.assignments || []) {
    if (!byPaper.has(item.paper_id)) byPaper.set(item.paper_id, { ...item, bookmarked: false, projects: [] });
    const projects = byPaper.get(item.paper_id).projects;
    if (item.project_name && !projects.includes(item.project_name)) projects.push(item.project_name);
  }
  papers = [...byPaper.values()];
  filterPapers();
  const id = new URLSearchParams(location.search).get("paper_id");
  const initial = id ? byPaper.get(Number(id)) : papers.length === 1 ? papers[0] : null;
  if (initial) {
    choosePaper(initial);
    const active = picker.querySelector('[aria-pressed="true"]');
    if (active) picker.scrollTop = active.offsetTop;
  } else if (id) pickerInfo.textContent = "This paper is no longer in your bookmarks or assignments.";
  if (assigned.status === "rejected")
    pickerInfo.textContent = "Assignments are unavailable. You can still open bookmarks.";
});
