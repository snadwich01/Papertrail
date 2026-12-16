/* Small homepage behaviours: mobile navigation and the footer year. */
const menuButton = document.getElementById("mobile-menu-button");
const mainNavigation = document.getElementById("main-navigation");

if (menuButton && mainNavigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = mainNavigation.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });

  mainNavigation.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      mainNavigation.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    });
  });
}

const year = document.getElementById("current-year");
if (year) {
  year.textContent = new Date().getFullYear();
}
