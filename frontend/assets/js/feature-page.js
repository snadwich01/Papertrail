/* Every signed-in page uses the same navigation, shortcuts and account check. */
const PaperTrailUI = (() => {
  // Small line icons share the same viewBox. Only these fixed paths become markup.
  const paths = {
    quote: "M4 5h6v7l-4 7H3l2.5-7H4zm11 0h6v7l-4 7h-3l2.5-7H15z",
    folderPlus: "M3 19V5h7l2 3h9v11H3Zm6-6h6m-3-3v6",
    people:
      "M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0zm4-4a4 4 0 0 1 0 8m5.5 9v-2a4 4 0 0 0-3-4",
    chart: "M21 12a9 9 0 1 1-9-9v9zm-6-9v6h6a8 8 0 0 0-6-6z",
    more: "M5 12h.01M12 12h.01M19 12h.01",
    dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0zm-2.2 5.3L21 21",
    compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zm-5.6-4.4-3 5.8-5.8 3 3-5.8z",
    author: "M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0zM3 21v-1a6 6 0 0 1 6-6h3.5M15 20l.5-2.5 5-5 2 2-5 5z",
    saved: "M6 21V4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 4v17l-6-4z",
    topic: "m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5",
    note: "M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M10 14l.6-3L19 2.6a1.4 1.4 0 0 1 2 2L12.6 13z",
    project:
      "M2.5 18.5v-13a2 2 0 0 1 2-2H10l2.5 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2zm0-9h19",
    assignment:
      "M8 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M9 3h6v4H9zM8.5 14l2.5 2.5 4.5-5",
    comment: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4zM7.5 8.5h9m-9 4H14",
    signout: "M10 4H4v16h6m6-13 5 5-5 5M8 12h13",
    close: "m6 6 12 12M6 18 18 6",
    menu: "M3 5h18M3 12h18M3 19h18",
    sidebar: "M3 4h18v16H3zM9 4v16",
    right: "m9 6 6 6-6 6",
    down: "m6 9 6 6 6-6",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    diagonal: "M6 18 18 6M7 6h11v11",
    plus: "M12 5v14M5 12h14",
    date: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h1m3 0h1m3 0h.1M8 17h1m3 0h1",
    paper: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5",
    filters: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z"
  };

  function icon(name) {
    return `<svg class="pt-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  }
  function iconBox(name, variant = "") {
    const box = document.createElement("span");
    box.className = "pt-icon-box " + variant;
    box.innerHTML = icon(name);
    return box;
  }

  const groups = [
    [
      "Workspace",
      [
        ["dashboard", "Overview", "dashboard"],
        ["discover-papers", "Discover papers", "compass"],
        ["authors", "Author history", "author"]
      ]
    ],
    [
      "My library",
      [
        ["saved-papers", "Bookmarks", "saved"],
        ["research-topics", "Research topics", "topic"],
        ["personal-notes", "Personal notes", "note"]
      ]
    ],
    [
      "Collaboration",
      [
        ["projects", "Projects", "project"],
        ["assignments", "Assignments", "assignment"],
        ["project-comments", "Project comments", "comment"]
      ]
    ]
  ];
  const page = document.body.dataset.page;
  const parent = { "project-details": "projects", "topic-details": "research-topics" }[page] || page;
  const sidebar = document.getElementById("pt-sidebar");
  const content = document.querySelector(".pt-dashboard-content");
  const topbar = document.querySelector(".pt-dashboard-topbar");
  const mobile = window.matchMedia("(max-width: 950px)");
  let breadcrumb = "";
  let links = "";
  for (const [group, items] of groups) {
    links += `<h2 class="pt-sidebar-label">${group}</h2>`;
    for (const [slug, label, symbol] of items) {
      const active = parent === slug;
      if (active) {
        breadcrumb =
          page === parent
            ? `<span>${group}</span>${icon("right")}<strong>${label}</strong>`
            : `<a href="${slug}.html">${label}</a>${icon("right")}<strong>${page === "project-details" ? "Project details" : "Topic details"}</strong>`;
      }
      links += `<a href="${slug}.html" class="pt-sidebar-link" ${active ? 'aria-current="page"' : ""} title="${label}">
        ${icon(symbol)}<span>${label}</span></a>`;
    }
  }
  sidebar.innerHTML = `
    <div class="pt-sidebar-top">
      <a class="pt-sidebar-logo" href="index.html" aria-label="PaperTrail homepage"><img src="assets/art/mark.svg" alt=""><span>PaperTrail</span></a>
      <button type="button" class="pt-icon-button" id="pt-sidebar-close" aria-label="Close navigation">${icon("close")}</button>
    </div>
    <nav aria-label="Main navigation">${links}</nav>
    <div class="pt-sidebar-profile">
      <span class="pt-user-avatar" id="sidebar-avatar">P</span>
      <span class="pt-account"><strong id="sidebar-name">Loading…</strong><small id="sidebar-email"></small></span>
      <button class="pt-icon-button" id="logout-button" type="button" title="Sign out" aria-label="Sign out">${icon("signout")}</button>
    </div>`;

  const search = `<form class="pt-global-search" role="search" action="discover-papers.html">
      ${icon("search")}<input name="q" type="search" aria-label="Search academic papers" placeholder="Search papers…" minlength="2" maxlength="200" required>
      <kbd>/</kbd></form>`;
  topbar.innerHTML = `
    <div class="pt-bar-inner">
      <button id="pt-menu-button" class="pt-icon-button" aria-label="Toggle navigation" aria-controls="pt-sidebar" type="button"></button>
      <div class="pt-breadcrumb">${breadcrumb}</div>
      ${page === "discover-papers" ? '<a href="dashboard.html" class="pt-small-brand"><img src="assets/art/mark.svg" alt="">PaperTrail</a>' : search}
      <details class="pt-new-menu">
        <summary class="pt-button">${icon("plus")} New ${icon("down")}</summary>
        <div>
          <a href="projects.html?new=1">${icon("project")}New project</a>
          <a href="research-topics.html?new=1">${icon("topic")}New topic</a>
          <a href="personal-notes.html">${icon("note")}Personal note</a>
          <a href="discover-papers.html">${icon("saved")}Find a paper to save</a>
        </div>
      </details>
    </div>`;

  document.querySelectorAll("[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
  const menu = document.getElementById("pt-menu-button");
  const close = document.getElementById("pt-sidebar-close");
  const backdrop = document.getElementById("pt-sidebar-backdrop");
  const create = topbar.querySelector("details");

  // Keep the busiest destinations within thumb reach on phones.
  const dock = document.createElement("nav");
  dock.className = "pt-mobile-dock";
  dock.setAttribute("aria-label", "Quick access");
  for (const [slug, label, symbol] of [
    ["dashboard", "Overview", "dashboard"],
    ["discover-papers", "Discover", "search"],
    ["saved-papers", "Saved", "saved"],
    ["projects", "Projects", "project"]
  ]) {
    const link = document.createElement("a");
    link.href = slug + ".html";
    link.innerHTML = icon(symbol) + label;
    if (parent === slug) link.setAttribute("aria-current", "page");
    dock.append(link);
  }
  const more = document.createElement("button");
  more.type = "button";
  more.innerHTML = icon("more") + "More";
  more.setAttribute("aria-controls", "pt-sidebar");
  dock.append(more);
  content.append(dock);
  let returnFocus = menu;
  more.addEventListener("click", () => {
    returnFocus = more;
    showNavigation(true);
  });

  // On small screens, focus stays inside the drawer until the user closes it.
  function showNavigation(open) {
    const drawerOpen = mobile.matches && open;
    document.body.classList.toggle("pt-sidebar-open", drawerOpen);
    document.body.classList.toggle("pt-compact", !mobile.matches && !open);
    sidebar.inert = mobile.matches && !open;
    content.inert = drawerOpen;
    menu.setAttribute("aria-expanded", String(open));
    more.setAttribute("aria-expanded", String(drawerOpen));
    menu.setAttribute("aria-label", open ? "Collapse navigation" : "Open navigation");
    menu.title = menu.getAttribute("aria-label");
    menu.innerHTML = icon(mobile.matches ? "menu" : "sidebar");
    if (drawerOpen) close.focus();
  }
  function resetNavigation() {
    showNavigation(!mobile.matches && appearance.get("pt-narrow-sidebar") !== "yes");
  }
  function closeDrawer() {
    if (!document.body.classList.contains("pt-sidebar-open")) return;
    showNavigation(false);
    returnFocus.focus();
  }
  resetNavigation();
  mobile.addEventListener("change", resetNavigation);
  menu.addEventListener("click", () => {
    returnFocus = menu;
    const opening = menu.getAttribute("aria-expanded") !== "true";
    if (!mobile.matches) appearance.set("pt-narrow-sidebar", opening ? "no" : "yes");
    showNavigation(opening);
  });
  close.addEventListener("click", closeDrawer);
  backdrop.addEventListener("click", closeDrawer);
  document.addEventListener("click", (event) => {
    if (!create.contains(event.target)) create.open = false;
  });
  document.addEventListener("focusin", (event) => {
    if (!create.contains(event.target)) create.open = false;
  });
  window.addEventListener("pageshow", () => {
    create.open = false;
    resetNavigation();
  });
  document.addEventListener("keydown", (event) => {
    if (document.querySelector("dialog[open]")) return;
    if (event.key === "Escape") {
      closeDrawer();
      if (create.open) {
        create.open = false;
        create.querySelector("summary").focus();
      }
    }
    if (document.body.classList.contains("pt-sidebar-open")) {
      if (event.key === "Tab") {
        const first = sidebar.querySelector("a");
        const last = document.getElementById("logout-button");
        if (event.shiftKey && event.target === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && event.target === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (
      event.key === "/" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.target.matches("input, textarea, select, [contenteditable]")
    ) {
      event.preventDefault();
      document.querySelector(".pt-global-search input, #paper-search-query")?.focus();
    }
  });

  // Creation stays out of the list until requested. Validation errors stay in the dialog.
  const dialog = document.getElementById("create-dialog");
  if (dialog) {
    const trigger = document.getElementById("create-open");
    function openForm() {
      dialog.showModal();
      dialog.querySelector("input").focus();
    }
    trigger.addEventListener("click", openForm);
    dialog.querySelector("[data-cancel]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => trigger.focus());
    const samePage = create.querySelector(`[href="${page}.html?new=1"]`);
    samePage.addEventListener("click", (event) => {
      event.preventDefault();
      create.open = false;
      openForm();
    });
    if (new URLSearchParams(location.search).get("new") === "1") {
      history.replaceState(null, "", location.pathname);
      openForm();
    }
  }

  // Highlight the row linked from Overview, even though it loaded after navigation.
  function revealLinkedRow() {
    if (!location.hash) return;
    const row = document.getElementById(location.hash.slice(1));
    if (row) {
      row.scrollIntoView({ block: "center" });
      row.classList.add("pt-current-row");
    }
  }
  return { icon, iconBox, revealLinkedRow };
})();

// Store the minimum needed to rebuild internal links. Never store note text.
const activity = {
  key: "",
  items: {},
  start(id) {
    if (!id) return;
    this.key = "pt-recent-" + id;
    try {
      this.items = JSON.parse(sessionStorage.getItem(this.key) || "{}") || {};
    } catch {
      this.items = {};
    }
  },
  save() {
    if (this.key)
      try {
        sessionStorage.setItem(this.key, JSON.stringify(this.items));
      } catch {}
  },
  clear() {
    this.items = {};
    this.save();
  },
  remember(type, title, id) {
    if (!this.key || !title || !id) return;
    this.items[type] = { title, id };
    this.save();
  },
  search(search, page) {
    const query = search.toString();
    const label = search.get("q") || search.get("author") || "Filtered papers";
    const record = { query, page, label };
    this.items.searches = [
      record,
      ...(this.items.searches || []).filter((item) => item.query !== query)
    ].slice(0, 5);
    this.save();
  },
  searchURL(item) {
    return "discover-papers.html?" + item.query + "&page=" + item.page;
  }
};
function notifyUser(text, undo) {
  const message = document.createElement("div");
  message.className = "pt-notification";
  message.setAttribute("role", "status");
  message.textContent = text;
  const close = document.createElement("button");
  close.type = "button";
  close.setAttribute("aria-label", "Dismiss");
  close.innerHTML = PaperTrailUI.icon("close");
  close.onclick = () => message.remove();
  let timer;
  function expire() {
    clearTimeout(timer);
    timer = setTimeout(() => message.remove(), undo ? 10000 : 3700);
  }
  if (undo) {
    const action = document.createElement("button");
    action.type = "button";
    action.textContent = "Undo";
    action.onclick = async () => {
      clearTimeout(timer);
      action.disabled = true;
      try {
        await undo();
        message.remove();
      } catch (error) {
        message.textContent = error.message;
        message.append(close);
        expire();
      }
    };
    message.append(action);
  }
  message.append(close);
  let stack = document.querySelector(".pt-notifications");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "pt-notifications";
    document.body.append(stack);
  }
  stack.append(message);
  message.onmouseenter = () => clearTimeout(timer);
  message.onmouseleave = expire;
  message.addEventListener("focusin", () => clearTimeout(timer));
  message.addEventListener("focusout", expire);
  expire();
}

function clearFeaturePageLogin() {
  activity.clear();
  for (const key of ["papertrail_access_token", "papertrail_user_id", "papertrail_full_name"]) {
    localStorage.removeItem(key);
  }
}

document.getElementById("logout-button").addEventListener("click", () => {
  clearFeaturePageLogin();
  location.href = "index.html";
});

async function loadFeaturePageAccount() {
  if (!localStorage.getItem("papertrail_access_token")) {
    location.replace("login.html");
    return;
  }
  try {
    const user = await PaperTrailAPI.get("/users/me");
    document.getElementById("sidebar-name").textContent = user.full_name || "PaperTrail member";
    document.getElementById("sidebar-email").textContent = user.email || "";
    activity.start(user.user_id);
    PaperTrailProfile.init(user);
    return user;
  } catch (error) {
    if (error.status === 401 || error.status === 403) clearFeaturePageLogin();
    location.replace("login.html");
  }
}

const featureAccountReady = loadFeaturePageAccount();
