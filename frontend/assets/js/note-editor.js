// Both the paper panel and Personal notes use this editor. Only send one write at a time.
function noteEditor({ area, save, status, remove, count }) {
  let id,
    original = "",
    existing = false,
    ready = false,
    saving = false,
    timer,
    revision = 0;
  function report(text, failed = false) {
    status.textContent = text;
    status.classList.toggle("error", failed);
  }
  function dirty() {
    return ready && area.value !== original;
  }
  function controls() {
    area.disabled = !ready;
    save.disabled = !ready || saving || !area.value.trim();
    save.textContent = saving ? "Saving…" : existing ? "Save changes" : "Save note";
    if (remove) {
      remove.hidden = !existing;
      remove.disabled = saving || !ready;
    }
    if (count) count.textContent = area.value.length + " / 10000";
  }
  function beforeLeave(event) {
    if (!dirty() && !saving) return;
    event.preventDefault();
    event.returnValue = true;
  }
  function mayLeave() {
    if (saving) {
      report("Wait for your note to finish saving.");
      return false;
    }
    if (dirty() && !window.confirm("Discard your unsaved changes?")) return false;
    clearTimeout(timer);
    return true;
  }
  function stop() {
    clearTimeout(timer);
    revision++;
    ready = false;
    window.removeEventListener("beforeunload", beforeLeave);
  }
  async function load(paper, bookmarked = true) {
    stop();
    const version = revision;
    id = paper.paper_id;
    existing = false;
    original = area.value = "";
    controls();
    report("Loading note…");
    try {
      const note = await PaperTrailAPI.get("/notes/" + id);
      if (version !== revision) return;
      original = area.value = note.note_content;
      existing = true;
    } catch (error) {
      if (version !== revision) return;
      if (error.status !== 404) {
        report(error.message, true);
        return;
      }
    }
    ready = bookmarked || existing;
    controls();
    report(ready ? "" : "Bookmark this paper to start a note.");
    window.addEventListener("beforeunload", beforeLeave);
  }
  async function write() {
    clearTimeout(timer);
    if (!ready || saving) return;
    const content = area.value.trim();
    if (!content) {
      report(
        existing
          ? "Use Delete note on Personal notes to remove the saved text."
          : "Enter a note before saving."
      );
      return;
    }
    if (content === original.trim()) {
      original = area.value;
      report("Saved");
      return;
    }
    const value = area.value;
    saving = true;
    report("Saving…");
    controls();
    let success = false;
    try {
      const method = existing ? "put" : "post";
      await PaperTrailAPI[method]("/notes/" + id, { note_content: content });
      existing = true;
      original = value;
      success = true;
      report(dirty() ? "Unsaved changes" : "Note saved");
    } catch (error) {
      report(error.message + " Your changes are unsaved. Retry with Save.", true);
    } finally {
      saving = false;
      controls();
      if (success && dirty()) schedule();
    }
  }
  function schedule() {
    clearTimeout(timer);
    controls();
    if (saving) return;
    if (!dirty()) {
      report(existing ? "Saved" : "");
      return;
    }
    report("Unsaved changes");
    timer = setTimeout(write, 1000);
  }
  area.oninput = schedule;
  area.onkeydown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      write();
    }
  };
  save.onclick = (event) => {
    event.preventDefault();
    write();
  };
  if (remove)
    remove.onclick = async () => {
      if (
        !ready ||
        saving ||
        !existing ||
        !window.confirm("Delete this private note and discard any unsaved edits?")
      )
        return;
      clearTimeout(timer);
      saving = true;
      controls();
      area.disabled = true;
      try {
        await PaperTrailAPI.delete("/notes/" + id);
        existing = false;
        original = area.value = "";
        report("Note deleted.");
      } catch (error) {
        report(error.message, true);
      } finally {
        saving = false;
        controls();
      }
    };
  return { load, write, stop, mayLeave };
}
