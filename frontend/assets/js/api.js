/* This shared helper sends requests from the website to our FastAPI backend. */
const PaperTrailAPI = {
  async request(path, options = {}) {
    /* Read the login token so the backend knows which user is making the request. */
    const token = localStorage.getItem("papertrail_access_token");
    const headers = {
      ...(options.headers || {})
    };

    /* Add the JSON content type only when this request actually sends a body. */
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    /* Attach the user's login token to protected API requests. */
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

    /* Read the server response and turn its JSON text into JavaScript data. */
    const responseText = await response.text();
    let data = {};

    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      data = { detail: responseText || "The server returned an unexpected response." };
    }

    /* Show a useful error message when FastAPI returns an unsuccessful response. */
    if (!response.ok) {
      let message = data.detail || "The request could not be completed.";

      if (Array.isArray(message)) {
        message = message.map(item => item.msg || "Invalid input").join(" ");
      }

      const error = new Error(message);
      error.status = response.status;
      throw error;
    }

    return data;
  },

  /* Get information from FastAPI without changing the database. */
  get(path) {
    return this.request(path, { method: "GET" });
  },

  /* Send new information to FastAPI, with or without a JSON body. */
  post(path, body) {
    const options = { method: "POST" };

    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }

    return this.request(path, options);
  },

  /* Delete a record or relationship through an existing DELETE endpoint. */
  delete(path) {
    return this.request(path, { method: "DELETE" });
  },

  /* Update an existing record through a protected PUT endpoint. */
  put(path, body) {
    return this.request(path, {
      method: "PUT",
      body: JSON.stringify(body)
    });
  }
};
