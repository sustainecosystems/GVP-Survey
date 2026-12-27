// Backend = a Google Apps Script web app bound to the SustainEco survey sheet.
// Set VITE_API_URL in .env (copy .env.example). Nothing secret lives in this file.
export const API_URL = (import.meta.env.VITE_API_URL || '').trim()

// Monday of Week 1. SustainEco can change this without touching any other file.
export const SURVEY_START = (import.meta.env.VITE_SURVEY_START || '2026-12-29').trim()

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
