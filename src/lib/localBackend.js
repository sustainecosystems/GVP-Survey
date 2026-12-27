import bundledLocations from '../data/locations.json'
import { PIN_HASH } from './config.js'
import { load, save } from './storage.js'
import { sha256Hex } from './sha256.js'

/**
 * PREVIEW MODE — used only while VITE_API_URL is empty.
 *
 * It lets the whole form be used and tested before the sheet backend is
 * connected: entries are kept on this phone and can be downloaded as a CSV
 * that opens in Excel. Once the Apps Script URL is set, this file is never
 * reached and every entry goes straight to the sheet.
 *
 * The PIN is held as a SHA-256 hash, so it is not readable in the page.
 * Real checking still happens on the server in connected mode.
 */

const KEY = 'gvp.localEntries'

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function sha256(text) {
  // crypto.subtle is switched off on plain http://, which is how a phone
  // reaches the dev server over Wi-Fi, so fall back to our own SHA-256.
  if (!globalThis.crypto?.subtle) return sha256Hex(text)
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function localEntries() { return load(KEY, []) }

export async function localAuth(pin) {
  await sleep(450)
  if (await sha256(String(pin)) !== PIN_HASH) {
    const err = new Error('That PIN is not right. Please check with your coordinator.')
    throw err
  }
  return { ok: true, token: `preview.${Date.now()}` }
}

export function localProgress() {
  const map = {}
  for (const e of localEntries()) {
    if (e.locationType !== 'Listed' || !e.gvpNo) continue
    const key = String(e.gvpNo)
    if (!map[key]) map[key] = { week1: false, week2: false }
    if (e.surveyWeek === 'Week 1') map[key].week1 = true
    if (e.surveyWeek === 'Week 2') map[key].week2 = true
  }
  return map
}

export async function localBootstrap() {
  await sleep(120)
  return { ok: true, locations: bundledLocations, progress: localProgress(), preview: true }
}

export async function localSubmit(entry) {
  await sleep(500)
  const rows = localEntries()
  if (rows.some(r => r.entryId === entry.entryId)) return { ok: true, duplicate: true }
  // Photos are not kept on the phone (they would fill its storage); the file
  // names that the sheet backend would create are recorded instead.
  const stamp = `${entry.visitDate}_${String(entry.visitTime || '00:00').replace(':', '')}`
  const tag = entry.locationType === 'Listed' && entry.gvpNo
    ? `GVP${String(entry.gvpNo).padStart(3, '0')}` : 'ADD'
  const { photos, ...rest } = entry
  rows.push({
    ...rest,
    submittedAt: new Date().toISOString(),
    photoNames: photos.map((_, i) => `${stamp}_${tag}_${i + 1}.jpg`)
  })
  save(KEY, rows)
  return { ok: true, preview: true, row: rows.length }
}

/* ---------- Download what has been collected, in the sheet's column order ---------- */

const COLUMNS = [
  'Entry ID', 'Submitted at', 'Date of visit', 'Time of visit', 'Survey week', 'Surveyor name',
  'Location type', 'GVP number', 'Locality or landmark', 'Ward', 'Zone', 'Latitude', 'Longitude',
  'Point shifted', 'New latitude', 'New longitude',
  'Waste accumulation', 'Waste burning', 'CCTV installed', 'CCTV working', 'Visible change',
  'Corrective action taken', 'Observations',
  'Photo 1', 'Photo 2', 'Photo 3', 'Photo 4', 'Photo 5'
]

function rowFor(e) {
  const listed = e.locationType === 'Listed'
  const names = e.photoNames || []
  return [
    e.entryId, e.submittedAt, e.visitDate, e.visitTime, e.surveyWeek, e.surveyorName,
    listed ? 'Listed' : 'Additional',
    listed ? e.gvpNo : '',
    listed ? e.locality : e.placeName,
    listed ? e.ward : '', listed ? e.zone : '',
    e.lat, e.lng,
    listed ? e.pointShifted : '',
    listed && e.pointShifted === 'Yes' ? e.newLat : '',
    listed && e.pointShifted === 'Yes' ? e.newLng : '',
    e.wasteAccumulation, e.wasteBurning, e.cctvInstalled,
    e.cctvInstalled === 'Yes' ? e.cctvWorking : '',
    e.visibleChange || '', e.correctiveAction, e.observations || '',
    names[0] || '', names[1] || '', names[2] || '', names[3] || '', names[4] || ''
  ]
}

/** The same rows the sheet would hold, for the app's Entries tab. */
export function localEntriesAsObjects() {
  return localEntries().map((e, i) => {
    const row = rowFor(e)
    const o = { _row: i + 2 }
    COLUMNS.forEach((name, c) => { o[name] = row[c] === null || row[c] === undefined ? '' : String(row[c]) })
    return o
  }).reverse()
}

export function downloadCsv() {
  const esc = v => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [COLUMNS.join(','), ...localEntries().map(e => rowFor(e).map(esc).join(','))]
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `GVP survey entries ${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function clearLocalEntries() { save(KEY, []) }
