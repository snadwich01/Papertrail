/* One shared helper for sending requests from the website to FastAPI. */
const PaperTrailAPI = {
  async request(path, options = {}) {
    const token = localStorage.getItem("papertrail_access_token");
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers
      });
    } catch (error) {
      throw new Error("Cannot reach PaperTrail. Check that FastAPI is running and browser access is allowed.");
    }

    const responseText = await response.text();
    let data = {};
    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      data = { detail: responseText || "The server returned an unexpected response." };
    }

    if (!response.ok) {
      let message = data.detail || "The request could not be completed.";
      if (Array.isArray(message)) {
        message = message.map(item => item.msg || "Invalid input").join(" ");
      }
      throw new Error(message);
    }

    return data;
  },

  get(path) {
    return this.request(path, { method: "GET" });
  },

  post(path, body) {
    return this.request(path, {
      method: "POST",
      body: JSON.stringify(body)
    });
  }
};
