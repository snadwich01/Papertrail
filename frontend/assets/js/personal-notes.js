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
  const items = papers.filter((p) => [p.title, p.doi, p.project_name].join(" ").toLowerCase().includes(q));
  const matches = items.length;
  picker.replaceChildren(new Option(items.length ? "Choose a paper…" : "No matches", ""));
  // A search must never silently switch or discard the active note.
  if (selected && !items.includes(selected)) items.unshift(selected);
  for (const p of items)
    picker.add(new Option(p.title + (p.bookmarked ? " (saved)" : " (assigned)"), p.paper_id));
  picker.value = selected ? String(selected.paper_id) : "";
  picker.disabled = !items.length;
  pickerInfo.textContent = q
    ? matches + (matches === 1 ? " match" : " matches")
    : papers.length
      ? "Choose a paper to view its private note."
      : "Bookmark a paper to start writing.";
}
async function choosePaper() {
  if (!editor.mayLeave()) {
    picker.value = selected ? String(selected.paper_id) : "";
    return;
  }
  selected = papers.find((p) => String(p.paper_id) === picker.value);
  editor.stop();
  panel.hidden = !selected;
  addBookmark.hidden = !selected || selected.bookmarked;
  noteEl("note-status").textContent = "";
  const url = new URL(location.href);
  if (selected) url.searchParams.set("paper_id", selected.paper_id);
  else url.searchParams.delete("paper_id");
  history.replaceState(null, "", url.pathname + url.search);
  if (!selected) return;
  noteEl("note-title").textContent = selected.title;
  noteEl("note-meta").textContent = "Changes save automatically after you pause typing.";
  activity.remember("paper", selected.title, selected.paper_id);
  await editor.load(selected, selected.bookmarked);
}
addBookmark.onclick = async () => {
  if (!selected || !editor.mayLeave()) return;
  addBookmark.disabled = picker.disabled = findNote.disabled = true;
  try {
    await PaperTrailAPI.post("/papers/" + selected.paper_id + "/bookmark");
    selected.bookmarked = true;
    addBookmark.hidden = true;
    filterPapers();
    await editor.load(selected);
    notifyUser("Paper bookmarked");
  } catch (error) {
    pickerInfo.textContent = error.message;
  } finally {
    addBookmark.disabled = picker.disabled = findNote.disabled = false;
  }
};
noteEl("note-form").onsubmit = (event) => {
  event.preventDefault();
  editor.write();
};
findNote.oninput = filterPapers;
picker.onchange = choosePaper;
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
  const byPaper = new Map(bookmarks.value.papers.map((p) => [p.paper_id, { ...p, bookmarked: true }]));
  for (const item of assigned.value?.assignments || []) {
    if (!byPaper.has(item.paper_id)) byPaper.set(item.paper_id, { ...item, bookmarked: false });
    else byPaper.get(item.paper_id).project_name = item.project_name;
  }
  papers = [...byPaper.values()];
  filterPapers();
  const id = new URLSearchParams(location.search).get("paper_id");
  if (id && papers.some((p) => String(p.paper_id) === id)) picker.value = id;
  else if (!id && papers.length === 1) picker.value = String(papers[0].paper_id);
  if (picker.value) await choosePaper();
  if (id && !picker.value)
    pickerInfo.textContent = "This paper is no longer in your bookmarks or assignments.";
  if (assigned.status === "rejected")
    pickerInfo.textContent = "Assignments are unavailable. You can still open bookmarks.";
});
