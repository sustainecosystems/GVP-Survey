export function load(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch { return fallback }
}

export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* quota / private mode */ }
}

export function remove(key) {
  try { localStorage.removeItem(key) } catch { /* ignore */ }
}

/* ---------- Session-only storage ----------
   The browser empties this when the tab is closed, so anything kept here
   has to be entered again next time. The PIN token lives here. */

export function loadSession(key, fallback = null) {
  try {
    const raw = sessionStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch { return fallback }
}

export function saveSession(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode */ }
}

export function removeSession(key) {
  try { sessionStorage.removeItem(key) } catch { /* ignore */ }
}
