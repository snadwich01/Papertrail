// Detect whether PaperTrail is running locally.
const IS_LOCAL =
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "localhost";

// Select the correct backend address.
const API_BASE_URL = IS_LOCAL
    ? "http://127.0.0.1:8000"
    : "https://papertrail-backend-5uty.onrender.com";