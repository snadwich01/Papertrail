// Keep the same controls on a saved search result and on its bookmark.
function paperActionIcon(button, icon) {
  button.classList.add("pt-paper-tool");
  button.insertAdjacentHTML("afterbegin", PaperTrailUI.icon(icon));
  return button;
}

function savedPaperActions(paper, onNote) {
  const tools = document.createDocumentFragment();
  const note = document.createElement("a");
  note.href = "personal-notes.html?paper_id=" + encodeURIComponent(paper.paper_id);
  note.textContent = "Note";
  if (onNote)
    note.onclick = (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onNote(true);
    };
  note.title = "Open private note";
  const cite = citationButton(paper);
  cite.textContent = "Cite";
  cite.setAttribute("aria-haspopup", "dialog");
  const organise = document.createElement("button");
  organise.type = "button";
  organise.textContent = "Add to…";
  organise.setAttribute("aria-haspopup", "dialog");
  organise.addEventListener("click", () => openPaperDestination(paper));
  tools.append(
    paperActionIcon(note, "note"),
    paperActionIcon(cite, "quote"),
    paperActionIcon(organise, "folderPlus")
  );
  return tools;
}

// Adding a paper to a shared project is always an explicit choice.
async function openPaperDestination(paper, onAdded) {
  const papers = Array.isArray(paper) ? paper : [paper];
  const dialog = document.createElement("dialog");
  dialog.className = "pt-destination";
  dialog.setAttribute("aria-labelledby", "add-paper-heading");
  dialog.innerHTML = `
    <header><h2 id="add-paper-heading">Add paper to…</h2>
      <button type="button" class="pt-icon-button" aria-label="Close">${PaperTrailUI.icon("close")}</button>
    </header>
    <p class="pt-destination-title"></p>
    <form>
      <div class="pt-destination-tabs">
        <label><input type="radio" name="destination" value="topic" checked>${PaperTrailUI.icon("topic")}Private topic</label>
        <label><input type="radio" name="destination" value="project">${PaperTrailUI.icon("project")}Shared project</label>
      </div>
      <label class="pt-destination-field"><span></span><select required disabled></select></label>
      <p role="status"></p>
      <footer><a href="research-topics.html?new=1"></a><button type="submit" class="pt-button" disabled>Add paper</button></footer>
    </form>`;
  document.body.append(dialog);
  dialog.querySelector(".pt-destination-title").textContent =
    papers.length === 1 ? papers[0].title : papers.length + " selected papers";
  const form = dialog.querySelector("form");
  const status = form.querySelector("[role=status]");
  const picker = form.querySelector("select");
  const save = form.querySelector("button");
  if (papers.length > 1) save.textContent = "Add " + papers.length + " papers";
  const newLink = form.querySelector("a");
  const close = dialog.querySelector("header button");
  const options = form.querySelectorAll("input");
  let loading = 0;
  let sending = false;
  function isTopic() {
    return form.elements.destination.value === "topic";
  }
  function route() {
    return isTopic() ? "research-topics" : "projects";
  }
  function clearMessage() {
    status.classList.remove("failed");
    status.replaceChildren();
    save.disabled = !picker.value;
  }

  async function loadOptions() {
    const run = ++loading;
    const topic = isTopic();
    form.querySelector(".pt-destination-field span").textContent = topic ? "Topic" : "Project you own";
    newLink.textContent = topic ? "+ New topic" : "+ New project";
    newLink.href = route() + ".html?new=1";
    picker.replaceChildren(new Option("Loading…", ""));
    picker.disabled = save.disabled = true;
    clearMessage();
    try {
      const data = await PaperTrailAPI.get("/" + route() + "/");
      if (run !== loading || !dialog.open) return;
      const items = topic ? data.topics : data.projects.filter((item) => item.your_role === "owner");
      picker.replaceChildren(new Option(topic ? "Choose a topic" : "Choose a project", ""));
      for (const item of items) {
        picker.add(
          topic ? new Option(item.topic_name, item.topic_id) : new Option(item.project_name, item.project_id)
        );
      }
      picker.disabled = !items.length;
      if (!items.length)
        status.textContent = topic
          ? "Create a topic to organise your papers."
          : "You can add papers to projects you own.";
    } catch (error) {
      if (run !== loading) return;
      picker.replaceChildren(new Option("Unavailable", ""));
      status.classList.add("failed");
      status.textContent = error.message;
    }
  }
  for (const option of options) option.addEventListener("change", loadOptions);
  picker.addEventListener("change", clearMessage);
  close.onclick = () => dialog.close();
  dialog.addEventListener("cancel", (event) => {
    if (sending) event.preventDefault();
  });
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending || !picker.value) return;
    sending = true;
    const destination = encodeURIComponent(picker.value);
    picker.disabled = save.disabled = close.disabled = true;
    newLink.hidden = true;
    for (const item of options) item.disabled = true;
    const done = [];
    let duplicates = 0;
    const failed = [];
    const endpoint = "/" + route() + "/" + destination + "/papers";
    // Reuse the same permission checks for each paper. Keep failed ones selected.
    for (const [index, item] of papers.entries()) {
      status.textContent = "Adding " + (index + 1) + " of " + papers.length + "…";
      try {
        await PaperTrailAPI.post(endpoint, { paper_id: Number(item.paper_id) });
        done.push(item.paper_id);
      } catch (error) {
        if (error.status === 409) {
          duplicates++;
          done.push(item.paper_id);
        } else failed.push(item.title + " — " + error.message);
      }
    }
    sending = false;
    close.disabled = false;
    picker.disabled = false;
    newLink.hidden = false;
    for (const item of options) item.disabled = false;
    if (onAdded) onAdded(done);
    const open = document.createElement("a");
    open.href = (isTopic() ? "topic" : "project") + "-details.html?id=" + destination;
    open.textContent = isTopic() ? "Open topic →" : "Open project →";
    const summary =
      papers.length === 1 && !duplicates && !failed.length
        ? "Paper added. "
        : done.length -
          duplicates +
          " added · " +
          duplicates +
          " already there · " +
          failed.length +
          " failed. ";
    status.classList.toggle("failed", !!failed.length);
    status.replaceChildren(summary);
    if (done.length) status.append(open);
    if (failed.length) status.append(document.createElement("br"), failed[0]);
    if (onAdded) {
      // Close to choose another batch, so successes are never resent by accident.
      picker.disabled = true;
      for (const item of options) item.disabled = true;
      newLink.hidden = true;
      if (failed.length) status.append(" Close to retry the remaining selection.");
    } else save.disabled = !failed.length;
    (done.length ? open : close).focus();
  });
  dialog.showModal();
  await loadOptions();
}

// A paper can be previewed before it is bookmarked. Notes and citations require a bookmark.
function paperTitle(paper, open) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "peek";
  button.setAttribute("aria-haspopup", "dialog");
  const title = paper.title || "Untitled publication";
  const cut = title.lastIndexOf(" ") + 1;
  const word = document.createElement("span");
  word.className = "last-word";
  word.textContent = title.slice(cut);
  word.insertAdjacentHTML("beforeend", PaperTrailUI.icon("right"));
  button.append(title.slice(0, cut), word);
  button.onclick = () => open(false);
  return button;
}
function paperPanel(paper, getSavedId, bookmark, editing = false) {
  const dialog = document.createElement("dialog");
  dialog.className = "quick";
  dialog.setAttribute("aria-labelledby", "quick-heading");
  dialog.innerHTML = `
   <header><span>Paper details</span><button class="pt-icon-button" aria-label="Close details">${PaperTrailUI.icon("close")}</button></header>
   <section>
     <span class="pt-paper-type"></span><h2 id="quick-heading"></h2>
     <p class="names"></p><p class="venue"></p>
     <div class="doirow"><span></span><button class="pt-secondary-button">Copy DOI</button></div>
     <div class="quick-actions"></div>
   </section>
   <section class="note">
     <h3>${PaperTrailUI.icon("note")} Private note</h3>
     <p class="hint">Bookmark this paper to write a note or generate a citation.</p>
     <button class="get pt-secondary-button">${PaperTrailUI.icon("saved")} Bookmark paper</button>
     <div class="editor" hidden>
       <textarea aria-label="Private note" disabled rows="6" maxlength="10000" placeholder="What stood out in this paper?"></textarea>
       <footer><span role="status"></span><button class="pt-button save" disabled>Save note</button></footer>
     </div>
   </section>`;
  document.querySelector("main").append(dialog);
  const find = (s) => dialog.querySelector(s);
  find(".pt-paper-type").textContent = (paper.publication_type || "Academic publication").replaceAll(
    "-",
    " "
  );
  find("h2").textContent = paper.title || "Untitled publication";
  find(".names").textContent = (paper.authors || []).join(", ");
  find(".venue").textContent = [paper.journal, paper.publication_year].filter(Boolean).join(" · ");
  find(".doirow").hidden = !paper.doi;
  find(".doirow span").textContent = paper.doi || "";
  find(".doirow button").onclick = async (e) => {
    const button = e.currentTarget;
    try {
      await navigator.clipboard.writeText(paper.doi);
      button.textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(find(".doirow span"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = "DOI selected";
    }
  };
  const actions = find(".quick-actions");
  if (/^https?:\/\//i.test(paper.original_link || "")) {
    const read = document.createElement("a");
    read.href = paper.original_link;
    read.target = "_blank";
    read.rel = "noopener noreferrer";
    read.textContent = "Read publication";
    actions.append(read);
  }
  const area = find("textarea");
  const editor = noteEditor({ area, save: find(".save"), status: find("[role=status]") });
  const get = find(".get");
  function close() {
    if (!get.disabled && editor.mayLeave()) dialog.close();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  find("header button").onclick = close;
  dialog.onclick = (e) => {
    if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) close();
  };
  dialog.onclose = () => {
    editor.stop();
    dialog.remove();
  };
  async function enable(id) {
    const saved = { ...paper, paper_id: id };
    activity.remember("paper", paper.title, id);
    get.hidden = true;
    find(".hint").textContent = "Only you can see this note. Edits save automatically.";
    find(".editor").hidden = false;
    const cite = citationButton(saved);
    cite.className = "pt-secondary-button";
    cite.textContent = "Cite";
    const add = document.createElement("button");
    add.className = "pt-secondary-button";
    add.textContent = "Add to…";
    add.onclick = () => openPaperDestination(saved);
    actions.append(paperActionIcon(cite, "quote"), paperActionIcon(add, "folderPlus"));
    await editor.load(saved);
    if (editing && dialog.open) area.focus();
  }
  get.onclick = async () => {
    get.disabled = true;
    find(".hint").textContent = "Saving paper…";
    const id = await bookmark();
    get.disabled = false;
    if (!id) {
      find(".hint").textContent = "Could not bookmark this paper. Please retry.";
      return;
    }
    editing = true;
    enable(id);
  };
  dialog.showModal();
  if (getSavedId()) enable(getSavedId());
}
