/* This script protects PaperTrail feature pages and fills in the signed-in user's details. */
const featurePageToken = localStorage.getItem("papertrail_access_token");

/* Remove every saved login value when the current session is no longer valid. */
function clearFeaturePageLogin() {
  localStorage.removeItem("papertrail_access_token");
  localStorage.removeItem("papertrail_user_id");
  localStorage.removeItem("papertrail_full_name");
}

/* Put text into an element only when that element exists on the current page. */
function setFeaturePageText(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value || "";
  }
}

/* Load the signed-in user's name and email from the protected account endpoint. */
async function loadFeaturePageAccount() {
  if (!featurePageToken) {
    window.location.href = "login.html";
    return;
  }

  try {
    const user = await PaperTrailAPI.get("/users/me");
    const fullName = user.full_name || "PaperTrail member";
    const initials = fullName.trim().split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join("");

    setFeaturePageText("sidebar-name", fullName);
    setFeaturePageText("sidebar-email", user.email);
    setFeaturePageText("topbar-name", fullName);
    setFeaturePageText("sidebar-avatar", initials || "P");
    setFeaturePageText("topbar-avatar", initials || "P");
    PaperTrailProfile.init(user);
    setFeaturePageText("account-email", user.email);
    return user;
  } catch (error) {
    clearFeaturePageLogin();
    window.location.href = "login.html";
  }
}

/* Display today's date in the top navigation bar. */
const featureDate = document.getElementById("current-date");

if (featureDate) {
  featureDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  }).format(new Date());
}

/* Open and close the sidebar when PaperTrail is used on a smaller screen. */
const featureBody = document.body;
const featureMenuButton = document.getElementById("pt-menu-button");
const featureCloseButton = document.getElementById("pt-sidebar-close");
const featureBackdrop = document.getElementById("pt-sidebar-backdrop");

function closeFeatureSidebar() {
  featureBody.classList.remove("pt-sidebar-open");

  if (featureMenuButton) {
    featureMenuButton.setAttribute("aria-expanded", "false");
  }
}

if (featureMenuButton) {
  featureMenuButton.addEventListener("click", () => {
    const isOpen = featureBody.classList.toggle("pt-sidebar-open");
    featureMenuButton.setAttribute("aria-expanded", String(isOpen));
  });
}

if (featureCloseButton) {
  featureCloseButton.addEventListener("click", closeFeatureSidebar);
}

if (featureBackdrop) {
  featureBackdrop.addEventListener("click", closeFeatureSidebar);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeFeatureSidebar();
  }
});

/* Sign out by clearing the token and returning to the public homepage. */
const featureLogoutButton = document.getElementById("logout-button");

if (featureLogoutButton) {
  featureLogoutButton.addEventListener("click", () => {
    clearFeaturePageLogin();
    window.location.href = "index.html";
  });
}

/* Verify the account before showing private feature-page information. */
const featureAccountReady = loadFeaturePageAccount();
