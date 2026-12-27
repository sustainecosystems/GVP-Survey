#!/usr/bin/env node
/**
 * Connects this page to an Apps Script web app you have already deployed.
 *
 *   npm run connect -- https://script.google.com/macros/s/AKfyc…/exec
 *
 * It checks the URL answers, then writes .env so the "Preview mode" banner
 * goes away and entries start going into the sheet.
 */
import { writeFileSync, existsSync, readFileSync } from 'node:fs'

const c = { g: s => `\x1b[32m${s}\x1b[0m`, y: s => `\x1b[33m${s}\x1b[0m`, b: s => `\x1b[1m${s}\x1b[0m`, d: s => `\x1b[2m${s}\x1b[0m` }
const die = m => { console.error(`\n${c.y('Stopped:')} ${m}\n`); process.exit(1) }

let url = (process.argv[2] || '').trim().replace(/^["']|["']$/g, '')
if (!url) {
  die('Give it the web app URL:\n         npm run connect -- https://script.google.com/macros/s/AKfyc…/exec')
}
// A bare deployment ID is fine too.
if (/^AKfyc[\w-]+$/.test(url)) url = `https://script.google.com/macros/s/${url}/exec`
if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) {
  die(`That does not look like a web app URL.\n         It should end in /exec, like:\n         https://script.google.com/macros/s/AKfyc…/exec\n         You gave: ${url}`)
}

console.log(c.b('\nChecking the web app…'))
let reply
try {
  const res = await fetch(url, { redirect: 'follow' })
  reply = await res.text()
  if (!res.ok) die(`The URL answered with ${res.status}. Check the deployment is live.`)
} catch (err) {
  die(`Could not reach the URL (${err.message}). Check your connection and the URL.`)
}

if (/accounts\.google\.com|Sign in/i.test(reply)) {
  die('That deployment is private — it asked for a Google sign-in.\n' +
      '         In the Apps Script editor: Deploy ▸ Manage deployments ▸ edit ▸\n' +
      '         set "Who has access" to Anyone, then run this again.\n' +
      '         (Entries are still guarded by the team PIN.)')
}

let parsed
try { parsed = JSON.parse(reply) } catch {
  die('The URL answered, but not with the survey backend.\n' +
      '         Make sure Code.gs is deployed and you copied the /exec URL of that deployment.')
}
if (!parsed.ok || parsed.service !== 'GVP survey') {
  die('Something is deployed there, but it is not the GVP survey backend.')
}
console.log(c.g('The backend answered correctly.'))

const start = process.env.GVP_SURVEY_START ||
  (existsSync('.env') && (readFileSync('.env', 'utf8').match(/^VITE_SURVEY_START=(.+)$/m) || [])[1]) ||
  '2026-12-29'

const sheetUrl = process.env.GVP_SHEET_URL ||
  (existsSync('.env') && (readFileSync('.env', 'utf8').match(/^VITE_SHEET_URL=(.+)$/m) || [])[1]) || ''

writeFileSync('.env', `# Written by npm run connect on ${new Date().toISOString().slice(0, 10)}
VITE_API_URL=${url}
VITE_SURVEY_START=${start.trim()}
${sheetUrl ? `VITE_SHEET_URL=${sheetUrl.trim()}\n` : ''}`)

console.log(`\n${c.g('Connected.')} Entries will now go into the sheet.\n`)
console.log(`Web app URL : ${url}`)
console.log(`Week 1 starts: ${start.trim()}  ${c.d('(change VITE_SURVEY_START in .env if needed)')}`)
console.log(`\nNow ${c.b('restart the dev server')} (Ctrl+C, then npm run dev) — the yellow banner will be gone.\n`)
