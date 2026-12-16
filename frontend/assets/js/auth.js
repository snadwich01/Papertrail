/* This file handles login and checks whether FastAPI and the database respond. */
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = document.getElementById("login-button");
const apiStatusText = document.getElementById("api-status-text");
const apiStatusDot = document.querySelector(".pt-status-dot");

function showLoginMessage(message, isSuccess = false) {
  loginMessage.textContent = message;
  loginMessage.classList.toggle("success", isSuccess);
}

function setLoginLoading(isLoading) {
  loginButton.disabled = isLoading;
  loginButton.querySelector(".button-label").textContent = isLoading ? "Signing in…" : "Sign in";
  loginButton.querySelector(".button-spinner").classList.toggle("d-none", !isLoading);
}

async function checkApiStatus() {
  apiStatusText.textContent = "Checking PaperTrail API…";
  apiStatusDot.classList.remove("online", "offline");

  try {
    const result = await PaperTrailAPI.get("/test-db");
    if (result.message && result.message.toLowerCase().includes("successful")) {
      apiStatusText.textContent = "PaperTrail API and database are connected";
      apiStatusDot.classList.add("online");
    } else {
      apiStatusText.textContent = "API responded, but database connection needs attention";
      apiStatusDot.classList.add("offline");
    }
  } catch (error) {
    apiStatusText.textContent = "API unavailable — start the backend";
    apiStatusDot.classList.add("offline");
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showLoginMessage("");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showLoginMessage("Enter both your email address and password.");
    return;
  }

  setLoginLoading(true);
  try {
    const result = await PaperTrailAPI.post("/users/login", { email, password });

    /* Keep the JWT token so private pages can make authenticated API requests. */
    localStorage.setItem("papertrail_access_token", result.access_token);
    localStorage.setItem("papertrail_user_id", String(result.user_id));
    localStorage.setItem("papertrail_full_name", result.full_name || "");

    window.location.href = "dashboard.html";
  } catch (error) {
    showLoginMessage(error.message);
  } finally {
    setLoginLoading(false);
  }
});

document.getElementById("toggle-password").addEventListener("click", () => {
  const passwordInput = document.getElementById("password");
  const showPassword = passwordInput.type === "password";
  passwordInput.type = showPassword ? "text" : "password";
  document.getElementById("toggle-password").textContent = showPassword ? "Hide" : "Show";
});

document.getElementById("check-api").addEventListener("click", checkApiStatus);
checkApiStatus();
