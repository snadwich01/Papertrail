// Presentation choices are shared by tabs. Research activity only lives in the signed-in tab.
const appearance = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  }
};
document.documentElement.dataset.theme = appearance.get("pt-theme") === "dark" ? "dark" : "light";
document.addEventListener("DOMContentLoaded", () => {
  const button = document.createElement("button");
  button.className = "pt-night";
  button.type = "button";
  function refresh() {
    const dark = document.documentElement.dataset.theme === "dark";
    button.title = dark ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", button.title);
    button.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      (dark
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>'
        : '<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>') +
      "</svg>";
  }
  button.onclick = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    appearance.set("pt-theme", root.dataset.theme);
    refresh();
  };
  refresh();
  const menu = document.querySelector(".pt-new-menu");
  if (menu) menu.before(button);
  else (document.getElementById("main-navigation") || document.body).append(button);
});
