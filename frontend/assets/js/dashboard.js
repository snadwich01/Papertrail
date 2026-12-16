/* This file protects the private dashboard and fills in the signed-in user's details. */
const dashboardToken = localStorage.getItem("papertrail_access_token");

/* Send visitors without a login token back to the login page. */
if (!dashboardToken) {
  window.location.href = "login.html";
}

/* Show the user's name, email and initials after checking the token with FastAPI. */
async function loadDashboardAccount() {
  try {
    const user = await PaperTrailAPI.get("/users/me");
    const fullName = user.full_name || "PaperTrail member";
    const firstName = fullName.trim().split(/\s+/)[0];
    const initials = fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join("");

    document.getElementById("welcome-heading").textContent = `Welcome back, ${firstName}.`;
    document.getElementById("sidebar-name").textContent = fullName;
    document.getElementById("sidebar-email").textContent = user.email;
    document.getElementById("topbar-name").textContent = fullName;
    document.getElementById("account-email").textContent = user.email;
    document.getElementById("sidebar-avatar").textContent = initials || "P";
    document.getElementById("topbar-avatar").textContent = initials || "P";
  } catch (error) {
    /* Remove an expired or invalid token before returning the user to login. */
    localStorage.removeItem("papertrail_access_token");
    localStorage.removeItem("papertrail_user_id");
    localStorage.removeItem("papertrail_full_name");
    window.location.href = "login.html";
  }
}

/* Display today's date in the top navigation bar. */
const currentDate = document.getElementById("current-date");
if (currentDate) {
  currentDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  }).format(new Date());
}

/* Open and close the sidebar on smaller screens. */
const dashboardBody = document.body;
const menuButton = document.getElementById("pt-menu-button");
const closeButton = document.getElementById("pt-sidebar-close");
const sidebarBackdrop = document.getElementById("pt-sidebar-backdrop");

function closeDashboardSidebar() {
  dashboardBody.classList.remove("pt-sidebar-open");
  menuButton.setAttribute("aria-expanded", "false");
}

menuButton.addEventListener("click", () => {
  const isOpen = dashboardBody.classList.toggle("pt-sidebar-open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

closeButton.addEventListener("click", closeDashboardSidebar);
sidebarBackdrop.addEventListener("click", closeDashboardSidebar);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeDashboardSidebar();
  }
});

/* Sign out by removing the saved login token and returning to the public homepage. */
document.getElementById("logout-button").addEventListener("click", () => {
  localStorage.removeItem("papertrail_access_token");
  localStorage.removeItem("papertrail_user_id");
  localStorage.removeItem("papertrail_full_name");
  window.location.href = "index.html";
});

/* Load the account only when a login token exists. */
if (dashboardToken) {
  loadDashboardAccount();
}
