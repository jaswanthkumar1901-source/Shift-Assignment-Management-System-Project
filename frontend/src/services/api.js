const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function resolveApiOrigin() {
  if (!configuredBase) {
    throw new ApiError("The API address is missing. Configure VITE_API_BASE_URL.", undefined, "API_CONFIGURATION");
  }

  let url;
  try { url = new URL(configuredBase); } catch { /* Report a configuration error below. */ }
  const path = url?.pathname.replace(/\/+$/, "");
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password ||
    url.search || url.hash || (path !== "" && path !== "/api")) {
    throw new ApiError("VITE_API_BASE_URL must contain a valid backend origin.", undefined, "API_CONFIGURATION");
  }

  if (window.location.protocol === "https:" &&
    (url.protocol !== "https:" || localHosts.has(url.hostname))) {
    throw new ApiError("The deployed app requires a public HTTPS backend origin.", undefined, "API_CONFIGURATION");
  }

  return url.origin;
}
const conflicts = {
  ASSIGNMENT_OVERLAP: "This staff member already has an overlapping shift.",
  SHIFT_ASSIGNMENT_OVERLAP: "This change would overlap an existing staff assignment.",
  DUPLICATE_ASSIGNMENT: "This staff member is already assigned to that shift.",
  SHIFT_HAS_ASSIGNMENTS: "Remove this shift’s assignments before deleting it.",
};
const defaults = {
  400: "Check the submitted details.", 401: "Please sign in again.",
  403: "You do not have access to this action.", 404: "This item could not be found.",
  409: "This change conflicts with existing data.", 429: "Too many requests.",
  503: "The service is temporarily unavailable. Check the current data before retrying a change.",
};

export class ApiError extends Error {
  constructor(message, status, code, retryAfter) {
    super(message);
    this.name = "ApiError";
    Object.assign(this, { status, code, retryAfter });
  }
}

export async function apiRequest(endpoint, { method = "GET", body, token, signal } = {}) {
  const base = resolveApiOrigin();
  let response;
  let content;
  try {
    response = await fetch(base + endpoint, {
      method, signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    content = await response.text();
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(
<<<<<<< Updated upstream
      "Unable to read a response from the API. Check your connection or contact support.",
=======
      navigator.onLine === false
        ? "You’re offline. Reconnect and try again."
        : "The browser couldn’t read a response from the API. Try again. If it continues, contact support.",
>>>>>>> Stashed changes
      undefined, "NETWORK_ERROR"
    );
  }

  let data;
  if (content && response.headers.get("content-type")?.includes("application/json")) {
    try { data = JSON.parse(content); } catch { /* Handled as an invalid response below. */ }
  } else {
    data = content;
  }

  if (!response.ok) {
    const code = data?.code;
    const retryAfter = response.headers.get("Retry-After");
    const safeMessage = data?.success === false && typeof code === "string" && typeof data.message === "string";
    const fallback = response.status >= 500 ? "The server is temporarily unavailable. Try again shortly." : "The request could not be completed.";
    const message = response.status < 500 && safeMessage
      ? (Object.hasOwn(conflicts, code) ? conflicts[code] : data.message)
      : defaults[response.status] ?? fallback;
    const seconds = /^\d+$/.test(retryAfter ?? "") ? Number(retryAfter) : null;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    const duration = [
      minutes && `${minutes} minute${minutes === 1 ? "" : "s"}`,
      remainingSeconds && `${remainingSeconds} second${remainingSeconds === 1 ? "" : "s"}`,
    ].filter(Boolean).join(" ");
    throw new ApiError(duration ? `${message} Try again in ${duration}.` : message,
      response.status, code, retryAfter);
  }
  if (data === undefined) throw new ApiError("The server returned an invalid response.");
  return data;
}

export const authApi = {
  register: (name, email, password) => apiRequest("/api/auth/register", {
    method: "POST", body: { name, email, password },
  }),
  login: (email, password) => apiRequest("/api/auth/login", {
    method: "POST", body: { email, password },
  }),
  getProfile: (token, signal) => apiRequest("/api/auth/me", { token, signal }),
  getStaff: (token, search, limit, cursor, signal) =>
    apiRequest(staffPath(search, limit, cursor), { token, signal }),
};

export function staffPath(search = "", limit = 20, after = null) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (search.trim()) params.set("search", search.trim());
  if (after) params.set("after", after);
  return `/api/auth/staff?${params}`;
}
