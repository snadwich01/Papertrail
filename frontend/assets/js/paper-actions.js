// Keep the same controls on a saved search result and on its bookmark.
function paperActionIcon(button, icon) {
  button.classList.add("pt-paper-tool");
  button.insertAdjacentHTML("afterbegin", PaperTrailUI.icon(icon));
  return button;
}

function savedPaperActions(paper) {
  const tools = document.createDocumentFragment();
  const note = document.createElement("a");
  note.href = "personal-notes.html?paper_id=" + encodeURIComponent(paper.paper_id);
  note.textContent = "Note";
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
async function openPaperDestination(paper) {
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
  dialog.querySelector(".pt-destination-title").textContent = paper.title;
  const form = dialog.querySelector("form");
  const status = form.querySelector("[role=status]");
  const picker = form.querySelector("select");
  const save = form.querySelector("button");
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
    status.textContent = "Adding paper…";
    try {
      await PaperTrailAPI.post(`/${route()}/${destination}/papers`, { paper_id: Number(paper.paper_id) });
      const open = document.createElement("a");
      open.href = (isTopic() ? "topic" : "project") + "-details.html?id=" + destination;
      open.textContent = isTopic() ? "Open topic →" : "Open project →";
      status.classList.remove("failed");
      status.replaceChildren("Paper added. ", open);
      open.focus();
    } catch (error) {
      status.classList.add("failed");
      status.textContent = error.message;
      save.disabled = false;
    } finally {
      sending = false;
      picker.disabled = close.disabled = newLink.hidden = false;
      for (const item of options) item.disabled = false;
    }
  });
  dialog.showModal();
  await loadOptions();
}
