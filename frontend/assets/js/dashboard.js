/* This page checks the login token and displays the account returned by FastAPI. */
const token = localStorage.getItem("papertrail_access_token");

if (!token) {
  window.location.href = "login.html";
} else {
  PaperTrailAPI.get("/users/me")
    .then((user) => {
      document.getElementById("welcome-heading").textContent = `Welcome, ${user.full_name}`;
      document.getElementById("account-email").textContent = `Signed in as ${user.email}`;
    })
    .catch(() => {
      localStorage.removeItem("papertrail_access_token");
      localStorage.removeItem("papertrail_user_id");
      localStorage.removeItem("papertrail_full_name");
      window.location.href = "login.html";
    });
}

document.getElementById("logout-button").addEventListener("click", () => {
  localStorage.removeItem("papertrail_access_token");
  localStorage.removeItem("papertrail_user_id");
  localStorage.removeItem("papertrail_full_name");
  window.location.href = "index.html";
});
