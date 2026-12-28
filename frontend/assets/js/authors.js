/* Browse authors from personal bookmarks and discover publications through Crossref. */
const authorList = document.getElementById("author-list");
const authorStatus = document.getElementById("author-status");
const authorMore = document.getElementById("author-more");
const historyMore = document.getElementById("history-more");
const historyStatus = document.getElementById("history-status");
const panel = document.getElementById("author-history");
const list = document.getElementById("author-papers");
let authorOffset = 0,
  authorQuery = "",
  historyOffset = 0,
  historyName = "",
  historyRun = 0,
  authorRun = 0;
let seen = new Set();
function authorElement(tag, text, cls = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  return el;
}
async function loadAuthors(reset) {
  if (reset) {
    authorOffset = 0;
    authorQuery = document.getElementById("author-query").value.trim();
    authorList.replaceChildren();
    authorMore.hidden = true;
  }
  const run = ++authorRun;
  authorMore.disabled = true;
  try {
    const data = await PaperTrailAPI.get(
      "/authors/?" + new URLSearchParams({ q: authorQuery, offset: authorOffset, limit: 50 })
    );
    if (run !== authorRun) return;
    for (const author of data.authors) {
      const card = authorElement("article", "", "pt-paper-result-card");
      card.append(
        authorElement("h3", author.author_name, "pt-paper-result-title"),
        authorElement(
          "p",
          `${author.paper_count} saved ${author.paper_count === 1 ? "publication" : "publications"}`
        )
      );
      const button = authorElement("button", "View publications", "pt-save-paper-button");
      button.type = "button";
      button.onclick = () => showHistory(author.author_name, author.author_id);
      card.append(button);
      authorList.append(card);
    }
    authorOffset += data.authors.length;
    authorMore.hidden = data.authors.length < 50;
    authorStatus.textContent = authorOffset
      ? `${authorOffset} authors from your bookmarked papers shown`
      : "No matching authors in your bookmarked papers. You can still search Crossref by name.";
  } catch (e) {
    if (run === authorRun) authorStatus.textContent = e.message;
  } finally {
    if (run === authorRun) authorMore.disabled = false;
  }
}
function renderPaper(paper, source) {
  const doi = (paper.doi || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
  const key = doi || (paper.title || "").trim().toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  const card = authorElement("article", "", "pt-paper-result-card");
  card.append(
    authorElement("h3", paper.title, "pt-paper-result-title"),
    authorElement(
      "p",
      [source, paper.publication_year, paper.publication_type, paper.doi].filter(Boolean).join(" · ")
    )
  );
  if (paper.authors?.length) card.append(authorElement("p", paper.authors.join(", ")));
  try {
    const url = new URL(paper.original_link);
    if (["http:", "https:"].includes(url.protocol)) {
      const link = authorElement("a", "Read publication");
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.append(link);
    }
  } catch {}
  const button = authorElement("button", "Bookmark paper", "pt-save-paper-button");
  button.type = "button";
  const status = authorElement("p", "", "pt-search-status");
  status.setAttribute("role", "status");
  button.onclick = async () => {
    button.disabled = true;
    button.textContent = "Saving…";
    try {
      const saved = paper.paper_id
        ? paper
        : await PaperTrailAPI.post("/papers/save", {
            title: paper.title,
            authors: paper.authors || [],
            publication_year: paper.publication_year || null,
            doi: paper.doi || null,
            publication_type: paper.publication_type || null,
            original_link: paper.original_link || null
          });
      if (!saved.paper_id) throw new Error("No paper ID returned.");
      const bookmark = await PaperTrailAPI.post(`/papers/${saved.paper_id}/bookmark`);
      button.textContent = "Bookmarked";
      status.textContent = bookmark.already_bookmarked
        ? "This paper is already in your library."
        : "Paper saved successfully.";
    } catch (e) {
      button.disabled = false;
      button.textContent = "Bookmark paper";
      status.textContent = e.message;
    }
  };
  card.append(button, status);
  list.append(card);
}
async function loadExternal(run) {
  historyMore.disabled = true;
  historyStatus.textContent = "Loading Crossref publications…";
  try {
    const data = await PaperTrailAPI.get(
      "/authors/external?" + new URLSearchParams({ q: historyName, offset: historyOffset })
    );
    if (run !== historyRun) return;
    data.papers
      .sort((a, b) => (b.publication_year || 0) - (a.publication_year || 0))
      .forEach((p) => renderPaper(p, "Crossref"));
    historyOffset = data.next_offset;
    historyMore.hidden = !data.has_more;
    historyStatus.textContent = `${seen.size} publications shown. Crossref name matches may include different people with the same name. Some publications may be missing.`;
  } catch (e) {
    if (run === historyRun) {
      historyStatus.textContent = e.message;
      historyMore.hidden = false;
    }
  } finally {
    if (run === historyRun) historyMore.disabled = false;
  }
}
async function showHistory(name, id) {
  const run = ++historyRun;
  historyName = name;
  historyOffset = 0;
  seen = new Set();
  panel.hidden = false;
  list.replaceChildren();
  historyMore.hidden = true;
  document.getElementById("author-heading").textContent = `Publications matching ${name}`;
  historyStatus.textContent = "Loading publications…";
  if (id) {
    try {
      const data = await PaperTrailAPI.get(`/authors/${id}/papers`);
      if (run !== historyRun) return;
      data.papers.forEach((p) => renderPaper(p, "PaperTrail catalogue"));
    } catch (e) {
      if (run !== historyRun) return;
    }
  }
  panel.scrollIntoView({ behavior: "smooth" });
  await loadExternal(run);
}
document.getElementById("author-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("author-query").value.trim();
  loadAuthors(true);
  if (name.length >= 2) showHistory(name);
  else {
    ++historyRun;
    panel.hidden = true;
  }
});
document.getElementById("author-query").addEventListener("input", (e) => {
  if (!e.target.value.trim()) {
    ++historyRun;
    panel.hidden = true;
    loadAuthors(true);
  }
});
document.getElementById("author-clear").onclick = () => {
  document.getElementById("author-query").value = "";
  ++historyRun;
  panel.hidden = true;
  loadAuthors(true);
};
authorMore.onclick = () => loadAuthors(false);
historyMore.onclick = () => loadExternal(historyRun);
featureAccountReady.then((user) => {
  if (!user) return;
  const name = (new URLSearchParams(location.search).get("q") || "").trim().slice(0, 200);
  document.getElementById("author-query").value = name;
  loadAuthors(true);
  if (name.length >= 2) showHistory(name);
});
