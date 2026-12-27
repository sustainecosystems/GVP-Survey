// Backend = a Google Apps Script web app bound to the SustainEco survey sheet.
// Set VITE_API_URL in .env (copy .env.example). Nothing secret lives in this file.
export const API_URL = (import.meta.env.VITE_API_URL || '').trim()

// Monday of Week 1. SustainEco can change this without touching any other file.
export const SURVEY_START = (import.meta.env.VITE_SURVEY_START || '2026-12-29').trim()

/**
 * PREVIEW MODE: on while no backend URL is set. The form works and entries are
 * kept on the phone (downloadable as CSV) so the page can be used and tested
 * before the sheet is connected.
 */
export const PREVIEW_MODE = !API_URL

/**
 * SHA-256 of the team PIN, used only in preview mode so that the PIN is not
 * readable in the page. In connected mode the PIN never leaves the server.
 * To change it: node -e "console.log(require('crypto').createHash('sha256').update('1234').digest('hex'))"
 */
export const PIN_HASH = '5313e5bf17148de844ff74be3663d47c6e361ca469b30a36337701233c89a15e'

/** The sheet itself, so the Progress tab can link straight to it. */
export const SHEET_URL = (import.meta.env.VITE_SHEET_URL || '').trim()

export const MAX_PHOTOS = 5
export const MIN_PHOTOS = 1
export const PHOTO_MAX_EDGE = 1600      // px on the longest side
export const PHOTO_QUALITY = 0.72       // JPEG quality after resize

export const STORAGE = {
  token: 'gvp.token',
  surveyor: 'gvp.surveyor',
  tab: 'gvp.tab',
  draft: 'gvp.draft',
  queue: 'gvp.queue',
  locations: 'gvp.locations',
  progress: 'gvp.progress'
}
