/* Connect the private note editor to the existing Notes and Bookmarks APIs. */
const notePaper = document.getElementById("note-paper");
const notePanel = document.getElementById("note-panel");
const noteContent = document.getElementById("note-content");
const noteSave = document.getElementById("note-save");
const noteDelete = document.getElementById("note-delete");
const noteBookmark = document.getElementById("note-bookmark");
const noteStatus = document.getElementById("note-status");
const notePickerStatus = document.getElementById("note-picker-status");
let notePapers = [];
let existingNote = false;
let noteReady = false;

// Display a message without interpreting user text as HTML.
function noteMessage(element, message, error = false) {
  element.textContent = message;
  element.className = `pt-search-status ${error ? "error" : ""}`;
}

// Display the number of characters currently in the editor.
function updateNoteLength() {
  document.getElementById("note-length").textContent = `${noteContent.value.length} / 10000`;
}

// Enable only the actions allowed for the selected paper and current note.
function lockNoteEditor(busy) {
  const paper = notePapers.find(item => String(item.paper_id) === notePaper.value);
  const canWrite = noteReady && paper && (paper.bookmarked || existingNote);
  notePaper.disabled = busy || !notePapers.length;
  noteContent.disabled = busy || !canWrite;
  noteSave.disabled = busy || !canWrite;
  noteDelete.disabled = busy || !noteReady;
  noteDelete.hidden = !existingNote;
  noteBookmark.disabled = busy;
  noteBookmark.hidden = !paper || paper.bookmarked;
}

// Load this user's existing note; a 404 means they have not written one yet.
async function loadPrivateNote() {
  const paper = notePapers.find(item => String(item.paper_id) === notePaper.value);
  noteReady = false;
  existingNote = false;
  noteContent.value = "";
  updateNoteLength();
  noteMessage(noteStatus, "");
  notePanel.hidden = !paper;
  if (!paper) { lockNoteEditor(false); return; }
  document.getElementById("note-title").textContent = paper.title;
  document.getElementById("note-meta").textContent = "Loading your note…";
  lockNoteEditor(true);
  try {
    const note = await PaperTrailAPI.get(`/notes/${paper.paper_id}`);
    existingNote = true;
    noteContent.value = note.note_content;
    document.getElementById("note-meta").textContent = "Your saved private note.";
    noteReady = true;
  } catch (error) {
    if (error.status === 404) {
      noteReady = true;
      document.getElementById("note-meta").textContent = paper.bookmarked ? "No note yet. Write your first note below." : "Bookmark this assigned paper before creating a note.";
    } else {
      document.getElementById("note-meta").textContent = "Could not load this note. Reopen the paper or refresh the page.";
      noteMessage(noteStatus, error.message, true);
    }
  } finally {
    noteSave.textContent = existingNote ? "Save changes" : "Save note";
    updateNoteLength();
    lockNoteEditor(false);
  }
}

// Bookmark an assigned paper first, as required by the existing backend.
noteBookmark.addEventListener("click", async () => {
  const paper = notePapers.find(item => String(item.paper_id) === notePaper.value);
  if (!paper) return;
  lockNoteEditor(true);
  try {
    await PaperTrailAPI.post(`/papers/${paper.paper_id}/bookmark`);
    paper.bookmarked = true;
    notePaper.selectedOptions[0].textContent = paper.title + " (saved)";
    await loadPrivateNote();
    if (noteReady) noteMessage(noteStatus, "Paper bookmarked. You can now save a personal note.");
  } catch (error) {
    noteMessage(noteStatus, error.message, true);
  } finally { lockNoteEditor(false); }
});

// Use POST for a new note and PUT for changes to an existing note.
document.getElementById("note-form").addEventListener("submit", async event => {
  event.preventDefault();
  const content = noteContent.value.trim();
  if (!content || !noteReady || noteSave.disabled) return;
  const id = notePaper.value;
  lockNoteEditor(true);
  try {
    if (existingNote) await PaperTrailAPI.put(`/notes/${id}`, {note_content: content});
    else await PaperTrailAPI.post(`/notes/${id}`, {note_content: content});
    await loadPrivateNote();
    if (noteReady) noteMessage(noteStatus, "Your private note was saved.");
  } catch (error) { noteMessage(noteStatus, error.message, true); }
  finally { lockNoteEditor(false); }
});

// Delete just this user's note without a browser confirmation popup.
noteDelete.addEventListener("click", async () => {
  if (!existingNote || !noteReady) return;
  const id = notePaper.value;
  lockNoteEditor(true);
  try {
    await PaperTrailAPI.delete(`/notes/${id}`);
    await loadPrivateNote();
    if (noteReady) noteMessage(noteStatus, "Your note was deleted. The paper was not deleted.");
  } catch (error) { noteMessage(noteStatus, error.message, true); }
  finally { lockNoteEditor(false); }
});

noteContent.addEventListener("input", updateNoteLength);
notePaper.addEventListener("change", loadPrivateNote);

// Combine bookmarks and personal assignments, without listing other users' papers or notes.
async function startPersonalNotes() {
  if (!await featureAccountReady) return;
  const results = await Promise.allSettled([PaperTrailAPI.get("/papers/bookmarks"), PaperTrailAPI.get("/assignments/my")]);
  if (results[0].status === "rejected") {
    noteMessage(notePickerStatus, "Could not load bookmarks: " + results[0].reason.message, true);
    return;
  }
  const bookmarks = results[0].value.papers;
  if (!Array.isArray(bookmarks)) { noteMessage(notePickerStatus, "Unexpected bookmark response.", true); return; }
  notePapers = bookmarks.map(paper => ({...paper, bookmarked: true}));
  if (results[1].status === "fulfilled") {
    for (const paper of results[1].value.assignments || []) {
      if (!notePapers.some(item => Number(item.paper_id) === Number(paper.paper_id))) {
        notePapers.push({...paper, bookmarked: false});
      }
    }
  }
  notePaper.replaceChildren(new Option("Choose a paper…", ""));
  for (const paper of notePapers) notePaper.add(new Option(paper.title + (paper.bookmarked ? " (saved)" : " (assigned)"), paper.paper_id));
  const requested = new URLSearchParams(location.search).get("paper_id");
  if (requested && notePapers.some(paper => String(paper.paper_id) === requested)) notePaper.value = requested;
  else if (notePapers.length === 1) notePaper.value = String(notePapers[0].paper_id);
  noteMessage(notePickerStatus, results[1].status === "rejected" ? "Assignments could not load. Saved papers are still available." : notePapers.length ? "Select a paper to view or write your private note." : "No saved or assigned papers yet. Visit Discover papers to bookmark one.", results[1].status === "rejected");
  await loadPrivateNote();
}
startPersonalNotes();
