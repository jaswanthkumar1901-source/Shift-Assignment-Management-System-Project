const key = "shiftboard-session-token";

export function readSessionToken() {
  try { return window.sessionStorage.getItem(key) || null; }
  catch { return null; }
}

export function saveSessionToken(token) {
  try {
    if (token) window.sessionStorage.setItem(key, token);
    else window.sessionStorage.removeItem(key);
  } catch { /* The active session can still work in memory if storage is blocked. */ }
}
