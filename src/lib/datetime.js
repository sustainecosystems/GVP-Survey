import { SURVEY_START } from './config.js'

const IST_OFFSET_MIN = 330 // UTC+05:30

/** Current wall-clock time in India, whatever the phone's timezone is. */
export function nowInIndia() {
  const now = new Date()
  return new Date(now.getTime() + (IST_OFFSET_MIN + now.getTimezoneOffset()) * 60000)
}

export function toDateInput(d) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function toTimeInput(d) {
  const p = n => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}`
}

/** Week 1 = first 7 days from the survey start date, Week 2 = the 7 days after. */
export function weekForDate(dateStr, startStr = SURVEY_START) {
  if (!dateStr) return 'Week 1'
  const day = new Date(`${dateStr}T00:00:00`)
  const start = new Date(`${startStr}T00:00:00`)
  if (isNaN(day) || isNaN(start)) return 'Week 1'
  const diffDays = Math.floor((day - start) / 86400000)
  return diffDays >= 7 ? 'Week 2' : 'Week 1'
}

export function prettyDateTime(dateStr, timeStr) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T${timeStr || '00:00'}:00`)
  if (isNaN(d)) return `${dateStr} ${timeStr || ''}`
  return d.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
  })
}

/** 2026-12-27_1942 — used for photo file names. */
export function fileStamp(dateStr, timeStr) {
  return `${dateStr}_${(timeStr || '0000').replace(':', '')}`
}
