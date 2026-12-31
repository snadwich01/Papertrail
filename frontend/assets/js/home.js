// Sample content stays in this tab. The demo never contacts the API.
const get = (id) => document.getElementById(id);
const menu = get("mobile-menu-button");
const nav = get("main-navigation");
function setMenu(open) {
  nav.classList.toggle("open", open);
  if (open) nav.querySelector("a").focus();
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
}
menu.onclick = () => setMenu(!nav.classList.contains("open"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
get("current-year").textContent = new Date().getFullYear();
let signedIn = false;
try {
  signedIn = Boolean(localStorage.getItem("papertrail_access_token"));
} catch {
  // A browser that blocks storage can still try the sample.
}
if (signedIn) {
  for (const link of document.querySelectorAll("[data-start]")) {
    link.href = "dashboard.html";
    link.textContent = "Open workspace →";
  }
  for (const link of document.querySelectorAll("[data-account]")) link.hidden = true;
  // Signed-in readers can open their workspace directly from the picture tour.
  for (const link of document.querySelectorAll("[data-workspace]")) {
    link.href = link.dataset.workspace + ".html";
    link.removeAttribute("data-show");
  }
}

const examples = [
  [
    "Urban trees and summer temperatures",
    "Rahman",
    "Maya",
    2025,
    "Compare shaded streets with the temperature readings from the city centre."
  ],
  [
    "Green spaces and urban health",
    "Chen",
    "Leo",
    2024,
    "Check how the authors measured access to neighbourhood parks."
  ],
  [
    "Heat exposure in coastal cities",
    "Ali",
    "Samira",
    2023,
    "Compare the coastal data with the inland sample."
  ]
].map(([title, family, given, publication_year, note]) => ({
  title,
  publication_year,
  authors: [{ family, given }],
  publication_type: "journal-article",
  container: "Sample Journal of Cities",
  volume: "8",
  issue: "2",
  page: "42–51",
  byline: `${given} ${family} · ${publication_year}`,
  saved: false,
  topics: new Set(),
  note,
  status: "In progress"
}));
let paper = examples[0];
const steps = {
  papers: [
    "Discover papers",
    "Find your next read.",
    "Search by title, author or DOI. Bookmark a paper to keep it in your library.",
    "discover-papers"
  ],
  save: [
    "Bookmarks",
    "One paper, many topics.",
    "File a bookmark under every topic it belongs to. Your collections stay private.",
    "saved-papers"
  ],
  notes: [
    "Personal notes",
    "Remember why it mattered.",
    "Keep a private note beside the paper, even when you share the source with a team.",
    "personal-notes"
  ],
  cite: [
    "Citations",
    "From paper to reference.",
    "Switch between six citation styles, then copy the draft into your bibliography.",
    "saved-papers"
  ],
  team: [
    "Projects",
    "See who’s finished.",
    "Assign papers to reviewers. Each completed review moves the circle closer to full.",
    "projects"
  ]
};
const tabs = [...document.querySelectorAll(".pt-tabs button")];
const topics = [...document.querySelectorAll("#example-save input")];

function sampleResults() {
  const query = get("sample-search").value.trim().toLowerCase();
  const items = get("sample-results");
  items.replaceChildren();
  for (const item of examples) {
    if (!(item.title + " " + item.byline).toLowerCase().includes(query)) continue;
    const row = document.createElement("div");
    row.className = "pt-sample-result";
    const info = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = item.title;
    const byline = document.createElement("small");
    byline.textContent = item.byline;
    info.append(heading, byline);
    const save = document.createElement("button");
    save.className = "pt-secondary-button";
    save.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 21V4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 4v17l-6-4z"/></svg>';
    save.append(item.saved ? "Saved" : "Save");
    save.setAttribute("aria-label", (item.saved ? "Saved, organise " : "Save ") + item.title);
    save.onclick = () => {
      paper = item;
      item.saved = true;
      showStep("save", true);
    };
    row.append(info, save);
    items.append(row);
  }
  if (!items.childElementCount) {
    const clear = document.createElement("button");
    clear.className = "pt-secondary-button";
    clear.textContent = "Show all three papers";
    clear.onclick = () => {
      get("sample-search").value = "";
      sampleResults();
      get("sample-search").focus();
    };
    items.append("No matches in this sample. ", clear);
  }
}
function updateTopics() {
  const count = paper.topics.size;
  get("sample-topic-status").textContent = count
    ? `${count} topic${count === 1 ? "" : "s"} selected`
    : "Bookmarked";
}
function updateCitation() {
  get("sample-reference").value = formatCitation(paper, get("sample-style").value);
  get("sample-copy").textContent = "Copy sample";
}
function updateProgress() {
  const done = paper.status === "Completed" ? 2 : 1;
  const ring = document.querySelector(".pt-mini-ring");
  ring.textContent = done * 50 + "%";
  ring.style.setProperty("--complete", ring.textContent);
  ring.style.setProperty(
    "--other",
    paper.status === "In progress" ? "var(--pt-terracotta)" : "var(--pt-beige)"
  );
  syncTour();
  get("sample-done").textContent = `${done} of 2 reviews complete`;
}
function showStep(step, focusTab = false) {
  const [label, title, description, slug] = steps[step];
  const active = tabs.find((tab) => tab.dataset.show === step);
  for (const tab of tabs) {
    tab.setAttribute("aria-pressed", String(tab === active));
    get(tab.getAttribute("aria-controls")).hidden = tab !== active;
  }
  get("demo-counter").textContent = `0${tabs.indexOf(active) + 1} / 05`;
  get("demo-heading").textContent = title;
  get("demo-detail").textContent = description;
  get("sample-location").textContent = label;
  const open = get("demo-open");
  open.hidden = !signedIn;
  open.href = slug + ".html";
  open.textContent = (step === "cite" ? "Open Bookmarks" : "Open " + label) + " →";
  get("chosen-paper").hidden = step === "papers" || step === "team";
  get("chosen-paper").querySelector("h3").textContent = paper.title;
  get("chosen-paper").querySelector("small").textContent = paper.byline;
  if (step === "papers") sampleResults();
  if (step === "save") {
    paper.saved = true;
    for (const box of topics) box.checked = paper.topics.has(box.value);
    updateTopics();
  }
  if (step === "notes") get("sample-note").value = paper.note;
  if (step === "cite") updateCitation();
  if (step === "team") {
    get("sample-status").value = paper.status;
    updateProgress();
  }
  syncTour();
  if (focusTab) {
    active.focus({ preventScroll: true });
    get("how-it-works").scrollIntoView({ block: "start" });
  }
}
for (const control of document.querySelectorAll("[data-show]")) {
  control.addEventListener("click", () => {
    setMenu(false);
    showStep(control.dataset.show, control.tagName === "BUTTON" && !tabs.includes(control));
    if (tabs.includes(control)) get("how-it-works").scrollIntoView({ block: "start" });
  });
}
get("sample-search").oninput = sampleResults;
for (const box of topics)
  box.onchange = () => {
    if (box.checked) paper.topics.add(box.value);
    else paper.topics.delete(box.value);
    updateTopics();
    syncTour();
  };
get("sample-note").oninput = (event) => {
  paper.note = event.target.value;
  get("tour-note").value = paper.note;
};
get("sample-style").onchange = updateCitation;
get("sample-copy").onclick = async () => {
  const ref = get("sample-reference");
  try {
    await navigator.clipboard.writeText(ref.value);
    get("sample-copy").textContent = "Copied!";
  } catch {
    ref.focus();
    ref.select();
    get("sample-copy").textContent = "Selected for copying";
  }
};
get("sample-status").onchange = (event) => {
  paper.status = event.target.value;
  updateProgress();
};
// The three illustrated chapters follow the same example as the longer demo below.
function syncTour() {
  document.querySelectorAll(".story-title").forEach((title) => (title.textContent = paper.title));
  get("tour-save").textContent = paper.saved ? "✓ Bookmarked" : "Bookmark";
  get("tour-save").setAttribute("aria-pressed", String(paper.saved));
  const tagged = paper.topics.has("Urban ecology");
  get("tour-topic").textContent = tagged ? "✓ Added to Urban ecology" : "Add to Urban ecology";
  get("tour-topic").setAttribute("aria-pressed", String(tagged));
  get("tour-note").value = paper.note;
  get("tour-reference").textContent = formatCitation(paper, "APA 7");
  const done = paper.status === "Completed";
  get("tour-count").textContent = done ? "2 of 2 reviewed" : "1 of 2 reviewed";
  get("tour-review").textContent = done ? "Reopen review" : "Finish review";
  get("tour-meter").value = done ? 2 : 1;
}
get("tour-save").onclick = () => {
  paper.saved = !paper.saved;
  if (!paper.saved) paper.topics.clear();
  for (const box of topics) box.checked = paper.topics.has(box.value);
  syncTour();
  updateTopics();
  sampleResults();
};
get("tour-topic").onclick = () => {
  paper.saved = true;
  if (paper.topics.has("Urban ecology")) paper.topics.delete("Urban ecology");
  else paper.topics.add("Urban ecology");
  topics[0].checked = paper.topics.has("Urban ecology");
  updateTopics();
  syncTour();
  sampleResults();
};
get("tour-note").oninput = (event) => {
  paper.note = event.target.value;
  get("sample-note").value = paper.note;
};
get("tour-cite").onclick = () => {
  const reference = get("tour-reference");
  reference.hidden = !reference.hidden;
  get("tour-cite").textContent = reference.hidden ? "Show APA citation" : "Hide APA citation";
  get("tour-cite").setAttribute("aria-expanded", String(!reference.hidden));
};
get("tour-review").onclick = () => {
  paper.status = paper.status === "Completed" ? "In progress" : "Completed";
  get("sample-status").value = paper.status;
  updateProgress();
};

showStep("papers");
