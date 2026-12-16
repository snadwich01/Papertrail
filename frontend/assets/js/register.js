/* This file sends new account details to the existing FastAPI registration endpoint. */
const registerForm = document.getElementById("register-form");
const registerMessage = document.getElementById("register-message");
const registerButton = document.getElementById("register-button");

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  registerMessage.classList.remove("success");
  registerMessage.textContent = "";

  const full_name = document.getElementById("full-name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirm-password").value;

  if (full_name.length < 2) {
    registerMessage.textContent = "Please enter your full name.";
    return;
  }
  if (password.length < 8) {
    registerMessage.textContent = "Your password must contain at least 8 characters.";
    return;
  }
  if (password !== confirmPassword) {
    registerMessage.textContent = "The passwords do not match.";
    return;
  }

  registerButton.disabled = true;
  registerButton.querySelector(".button-label").textContent = "Creating account…";
  registerButton.querySelector(".button-spinner").classList.remove("d-none");

  try {
    const result = await PaperTrailAPI.post("/users/register", { full_name, email, password });
    registerMessage.classList.add("success");
    registerMessage.textContent = `Account created for ${result.full_name}. Taking you to sign in…`;
    setTimeout(() => { window.location.href = "index.html"; }, 1300);
  } catch (error) {
    registerMessage.textContent = error.message;
  } finally {
    registerButton.disabled = false;
    registerButton.querySelector(".button-label").textContent = "Create account";
    registerButton.querySelector(".button-spinner").classList.add("d-none");
  }
});
