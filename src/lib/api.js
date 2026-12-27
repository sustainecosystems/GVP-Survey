import { API_URL, PREVIEW_MODE, STORAGE } from './config.js'
import { localAuth, localBootstrap, localProgress, localSubmit, localEntriesAsObjects } from './localBackend.js'
import { load, save, remove, loadSession, saveSession, removeSession } from './storage.js'

export class ApiError extends Error {
  constructor(message, { offline = false, status = 0 } = {}) {
    super(message)
    this.offline = offline
    this.status = status
  }
}

/**
 * The PIN token is kept for this browser tab only: close the tab, or open the
 * link in a new one, and the PIN is asked for again. A reload inside the same
 * tab keeps it, so a mis-tap does not interrupt a surveyor mid-entry.
 */
export function getToken() { return loadSession(STORAGE.token, null) }

export function setToken(t) {
  remove(STORAGE.token)                       // clear any token left by an older version
  t ? saveSession(STORAGE.token, t) : removeSession(STORAGE.token)
}

/**
 * Lock the page again. The half-finished entry, the surveyor's name and
 * anything still waiting to be sent are kept — only the PIN is forgotten.
 */
export function signOut() { setToken(null) }

/**
 * Apps Script web apps reject a JSON pre-flight, so we post text/plain:
 * that keeps the request "simple" and CORS-free. The body is still JSON.
 */
async function post(action, payload = {}, { timeout = 45000 } = {}) {
  if (!API_URL) throw new ApiError('The survey backend is not configured yet (VITE_API_URL is empty).')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  let res
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: getToken(), ...payload }),
      signal: controller.signal
    })
  } catch (e) {
    throw new ApiError('No connection. Your entry is saved on this phone — try again when you have signal.', { offline: true })
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) throw new ApiError(`The server replied with an error (${res.status}).`, { status: res.status })

  let data
  try { data = JSON.parse(await res.text()) }
  catch { throw new ApiError('The server sent an unexpected reply. Check the web app URL and that it is deployed for "Anyone".') }

  if (data.error === 'UNAUTHORISED') { setToken(null); throw new ApiError('Your session has ended. Please enter the team PIN again.', { status: 401 }) }
  if (data.error === 'UNKNOWN_ACTION') {
    throw new ApiError('The sheet backend is an older version. Paste apps-script/ALL-IN-ONE.gs into the Apps Script editor again and redeploy.')
  }
  if (data.error) throw new ApiError(data.message || data.error)
  return data
}

/** The PIN is checked on the server; it is never stored in this app. */
export async function verifyPin(pin) {
  if (PREVIEW_MODE) { const d = await localAuth(pin); setToken(d.token); return d }
  const data = await post('auth', { pin, token: null })
  setToken(data.token)
  return data
}

/** Locations + progress in one call, so the form opens ready to use. */
export function fetchBootstrap() {
  return PREVIEW_MODE ? localBootstrap() : post('bootstrap')
}
export function fetchProgress() {
  return PREVIEW_MODE ? Promise.resolve({ ok: true, progress: localProgress() }) : post('progress')
}
/** The rows of the sheet's Entries tab, newest first. */
export function fetchEntries(limit = 200) {
  if (PREVIEW_MODE) {
    const entries = localEntriesAsObjects().slice(0, limit)
    return Promise.resolve({ ok: true, entries, total: entries.length })
  }
  return post('entries', { limit })
}

export function submitEntry(entry) {
  return PREVIEW_MODE ? localSubmit(entry) : post('submit', { entry }, { timeout: 120000 })
}

/* ---------- Offline queue (retry never creates a duplicate row: the server
   de-duplicates on entryId) ---------- */
export function queuedEntries() { return load(STORAGE.queue, []) }
export function enqueue(entry) {
  const q = queuedEntries().filter(e => e.entryId !== entry.entryId)
  q.push(entry)
  save(STORAGE.queue, q)
}
export function dequeue(entryId) {
  save(STORAGE.queue, queuedEntries().filter(e => e.entryId !== entryId))
}

export async function flushQueue() {
  const results = { sent: 0, left: 0 }
  for (const entry of queuedEntries()) {
    try {
      await submitEntry(entry)
      dequeue(entry.entryId)
      results.sent++
    } catch (e) {
      if (e.status === 401) throw e
      results.left++
      break // keep order, stop on the first failure
    }
  }
  results.left = queuedEntries().length
  return results
}
