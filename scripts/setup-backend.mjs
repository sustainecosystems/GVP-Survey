#!/usr/bin/env node
/**
 * Creates the survey backend inside the Google Sheet and connects
 * this app to it. Run:  npm run setup:backend
 *
 * What it does for you:
 *   1. installs clasp (Google's Apps Script command line tool)
 *   2. signs you in to Google, once, in your browser
 *   3. creates an Apps Script project bound to the survey sheet
 *   4. pushes Code.gs, Locations.gs and the web-app settings
 *   5. deploys it as a web app open to anyone (the PIN still guards entries)
 *   6. writes the resulting URL into .env, so the app stops showing
 *      "Preview mode" and starts writing to the sheet
 *
 * Two things only you can do, and it tells you when: approve the Google
 * sign-in, and click Run on setUp() once so Google can ask for permission.
 */

import { execSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'

const SHEET_ID = process.env.GVP_SHEET_ID || '1EHeDOJsNWlUNqwJSHKj5UjDhKVdWe9o309BNRz73s0o'
const SURVEY_START = process.env.GVP_SURVEY_START || '2026-12-29'
const CLASP = 'npx --yes @google/clasp@2.4.2'

const c = { g: s => `\x1b[32m${s}\x1b[0m`, y: s => `\x1b[33m${s}\x1b[0m`, b: s => `\x1b[1m${s}\x1b[0m`, d: s => `\x1b[2m${s}\x1b[0m` }
const step = (n, t) => console.log(`\n${c.b(`[${n}/6] ${t}`)}`)
const die = msg => { console.error(`\n${c.y('Stopped:')} ${msg}\n`); process.exit(1) }

function run(cmd, { capture = false, allowFail = false } = {}) {
  try {
    return capture
      ? execSync(cmd, { encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'] })
      : (execSync(cmd, { stdio: 'inherit' }), '')
  } catch (err) {
    if (allowFail) return (err.stdout || '') + (err.stderr || '')
    const out = (err.stdout || '') + (err.stderr || '')
    if (out.trim()) console.error(out)
    throw err
  }
}

async function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(question)
  rl.close()
  return answer.trim()
}

console.log(c.b('\nGVP survey — connecting the page to the Google Sheet\n'))
console.log(c.d(`Sheet: https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`))

/* 1. Google sign-in --------------------------------------------------- */
step(1, 'Signing in to Google')
const loggedIn = existsSync(join(homedir(), '.clasprc.json'))
if (loggedIn) {
  console.log(c.g('Already signed in.'))
} else {
  console.log('A browser window will open. Sign in with the SustainEco account that owns the sheet,')
  console.log('and allow the Apps Script permissions it asks for.')
  console.log(c.d('(Nothing is sent anywhere else — the sign-in is between you and Google.)'))
  await ask('\nPress Enter to open the browser… ')
  run(`${CLASP} login`)
  if (!existsSync(join(homedir(), '.clasprc.json'))) die('The sign-in did not complete. Run the command again.')
}

/* 2. Apps Script API --------------------------------------------------- */
step(2, 'Checking that the Apps Script API is on')
console.log('If the next step fails, switch it on here (one toggle, once per account):')
console.log(c.d('  https://script.google.com/home/usersettings'))

/* 3. Create the bound project ------------------------------------------ */
step(3, 'Creating the script inside the sheet')
if (existsSync('.clasp.json')) {
  const existing = JSON.parse(readFileSync('.clasp.json', 'utf8'))
  console.log(c.g(`Already created: ${existing.scriptId}`))
} else {
  const out = run(
    `${CLASP} create --type sheets --title "GVP Survey Backend" --parentId ${SHEET_ID} --rootDir apps-script`,
    { capture: true, allowFail: true }
  )
  console.log(out.trim())
  if (!existsSync('.clasp.json')) {
    if (/User has not enabled the Apps Script API/i.test(out)) {
      die('Switch on the Apps Script API at https://script.google.com/home/usersettings, then run this again.')
    }
    die('The script could not be created. The message above says why.')
  }
  console.log(c.g('Created and bound to the sheet.'))
}

/* 4. Push the code ----------------------------------------------------- */
step(4, 'Uploading Code.gs and the 144 locations')
run(`${CLASP} push --force`)
console.log(c.g('Uploaded.'))

/* 5. Authorise by running setUp once ----------------------------------- */
step(5, 'Preparing the sheet (this part needs your click)')
const scriptId = JSON.parse(readFileSync('.clasp.json', 'utf8')).scriptId
const editorUrl = `https://script.google.com/d/${scriptId}/edit`
console.log(`\nOpen:   ${c.b(editorUrl)}`)
console.log('Then:   choose the function ' + c.b('setUp') + ' at the top and click ' + c.b('Run') + '.')
console.log('        Google will ask for permission — on the "unverified app" screen choose')
console.log('        Advanced ▸ Go to GVP Survey Backend, then Allow.')
console.log(c.d('\nThat one run creates the Entries, Locations and Progress tabs, the photos'))
console.log(c.d('folder, and the team PIN. It cannot be done from here: only you can approve it.'))
spawnSync(process.platform === 'win32' ? 'cmd' : 'open',
  process.platform === 'win32' ? ['/c', 'start', '', editorUrl] : [editorUrl],
  { stdio: 'ignore' })
await ask('\nPress Enter once setUp has finished running… ')

/* 6. Deploy and write .env --------------------------------------------- */
step(6, 'Deploying the web app and connecting this page')
const deployOut = run(`${CLASP} deploy --description "GVP survey form"`, { capture: true, allowFail: true })
console.log(deployOut.trim())
const match = deployOut.match(/(AKfyc[\w-]+)/)
if (!match) die('No deployment ID came back. Open the editor and use Deploy ▸ New deployment ▸ Web app instead.')

const execUrl = `https://script.google.com/macros/s/${match[1]}/exec`
const env = `# Written by npm run setup:backend on ${new Date().toISOString().slice(0, 10)}
VITE_API_URL=${execUrl}
VITE_SURVEY_START=${SURVEY_START}
`
writeFileSync('.env', env)

console.log(`\n${c.g('Done.')} The page now writes to the sheet.\n`)
console.log(`Web app URL : ${execUrl}`)
console.log(`Written to  : .env`)
console.log(`\nNext: ${c.b('npm run dev')}  (restart it if it was already running)`)
console.log(`Then open the printed network URL on a phone and enter the team PIN.\n`)
console.log(c.d('Later changes to apps-script/*.gs: npm run push:backend, then npm run deploy:backend.'))
