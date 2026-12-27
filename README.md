# GVP & waste burning survey

A mobile web form for SustainEco field staff. Each submission becomes one row in the
Google Sheet, and each photo is saved to a Drive folder owned by SustainEco and
linked from the row. Built in React (Vite); every section of the form is its own
component.

Built against **GVP Survey Web Page Requirements.pdf** (27 December 2026), with all
144 Annex A locations imported from **GVP Survey Locations.xlsx**.

---

## How it fits together

```
Phone  ──►  React page (this repo)  ──►  Apps Script web app  ──►  Google Sheet (Entries, Progress)
                                                              └─►  Drive folder (photos)
```

The team PIN lives in the Apps Script project on the account. The page
sends what the surveyor types and the server decides — **the PIN is not in the
page's code, is never displayed, and cannot be read from the browser.**

## 1. The sheet backend

The backend is an Apps Script web app inside the survey spreadsheet. It creates
the `Entries`, `Locations` and `Progress` tabs by itself on first use, so there
is nothing to run by hand.

<details>
<summary>Doing it by hand instead</summary>

1. Open the sheet → **Extensions ▸ Apps Script**. (Creating the project from
   script.google.com instead also works — `SHEET_ID` at the top of the code
   points it at the right sheet either way.)
2. Select everything in `Code.gs` and replace it with the whole of
   **`apps-script/ALL-IN-ONE.gs`** — code and the 144 locations in one file.
   (Or paste `Code.gs` and `Locations.gs` into two files, same result.)
3. Save, choose **`setUp`** in the function list, click **Run**, and approve
   the permissions.
4. **Deploy ▸ New deployment ▸ Web app**, *Execute as* **Me**, *Who has access*
   **Anyone**. (Entries are still guarded by the PIN; the sheet and photos stay private.)
5. Copy the `/exec` URL, then run:

   ```bash
   npm run connect -- https://script.google.com/macros/s/AKfyc…/exec
   ```

   It tests the URL, tells you if the deployment is still private, and writes `.env` for you.
</details>

### The PIN

`setUp` sets it to the PIN SustainEco asked for. To change it later, run
`setTeamPin("<the new PIN>")` in the Apps Script editor, or edit the `TEAM_PIN` script
property under **Project Settings**. The PIN is asked for again whenever the page is opened in a new tab, or after the tab is closed — it is kept for that tab only, so a reload mid-entry does not interrupt a surveyor.
In preview mode only, the page checks the PIN against a SHA-256 hash in
`src/lib/config.js` — the PIN itself is still not in the code, and in connected
mode it never leaves the server.

## 2. Changing things later

| To do this | Run |
|---|---|
| Edit the backend code | paste `apps-script/ALL-IN-ONE.gs` into the editor, then Deploy ▸ Manage deployments ▸ New version |
| Add, move or remove a survey point | Edit the **Locations** tab in the sheet |
| Change the survey start date | `VITE_SURVEY_START` in `.env` |
| Rebuild the Progress tab | Sheet menu **GVP Survey ▸ Rebuild Progress tab** |

## 3. Publish

The repository publishes itself to GitHub Pages: [.github/workflows/deploy.yml](.github/workflows/deploy.yml)
builds on every push to `main` and deploys the result.

Every push to `main` builds the site and force-pushes the result to the
`gh-pages` branch. The build settings live in [.env.production](.env.production),
so there is nothing to add on GitHub except turning Pages on, once:

**Settings ▸ Pages ▸ Source → Deploy from a branch → `gh-pages` → `/ (root)` → Save**

GitHub no longer switches Pages on by itself when a `gh-pages` branch appears,
and it refuses the API call that would do it from a workflow, so this one
setting has to be clicked by a repository admin.

The site appears at `https://<owner>.github.io/GVP-Survey/`. Share that link
with the field team. Nothing runs on a developer's server: the page is static
files, and the data is the organisation's own sheet and Drive folder.

None of the values in `.env.production` are secrets — a static site exposes
whatever it calls at runtime. The gate on the data is the team PIN, which lives
only in the Apps Script backend and is nowhere in this repository. To point the
site at a different Apps Script deployment, edit `VITE_API_URL` there and push.

To host somewhere else instead (Netlify, Vercel, Cloudflare Pages), run
`npm run build` and upload `dist/`. It uses the same `.env.production` values.

---

## What the page does

| Requirement | Where |
|---|---|
| Shared team PIN, not shown | `components/PinGate.jsx` + `handleAuth_` in Code.gs |
| Date, time (IST) and week auto-filled, editable, kept if edited | `components/VisitSection.jsx`, `lib/datetime.js` |
| Searchable list of 144 points, ward/zone/coordinates auto-filled, "Open in map" | `components/LocationPicker.jsx`, `LocationSection.jsx` |
| Points already done in the chosen week are marked | picker rows + Progress tab |
| One entry per location per week — message before a second one | `ConfirmDialog` in `SurveyForm.jsx` |
| Additional location with "Use my current location", coordinates typeable | `LocationSection.jsx` |
| Yes/No questions, nothing pre-selected, CCTV-working and Week-2 questions conditional | `FindingsSection.jsx`, `YesNo.jsx` |
| 1–5 photos, taken or uploaded, shrunk before upload, removable preview | `PhotosSection.jsx`, `lib/photos.js` |
| Won't submit while an answer is missing, and says which | `lib/validation.js`, `SubmitBar.jsx` |
| Network drops: answers and photos kept, retry makes no duplicate row | queue in `lib/api.js` + `entryId` check in `handleSubmit_` |
| Several surveyors at once | `LockService` in `handleSubmit_` |
| Real dates/times and exact "Yes"/"No" in the sheet | `handleSubmit_` number formats |
| Photos named `2026-12-27_1942_GVP026_1.jpg`, `ADD` for extra points | `savePhotos_` |
| Progress tab, auto-updating, with totals | `rebuildProgress_` + `components/ProgressTab.jsx` |

## Checks before handover (section 7 of the brief)

Run these on one Android phone and one iPhone:

1. Listed-location entry → row has the right ward, zone and coordinates.
2. Additional-location entry → saved with its coordinates.
3. A Week 1 and a Week 2 entry for one point → Progress shows both as done.
4. A second entry for the same point in the same week → the message appears.
5. An edited date/time is saved as edited; **Submitted at** still shows the real time.
6. A photo taken in the page and one uploaded both open from the sheet.
7. Leave an answer out → it will not submit and names the missing field.
8. **File ▸ Download ▸ .xlsx** opens in Excel with every column filled.

## Day-to-day for SustainEco

- **Add or move a point:** edit the **Locations** tab. Phones pick it up on next open.
- **Change the PIN:** `setTeamPin("…")` in the Apps Script editor.
- **Progress out of date:** sheet menu **GVP Survey ▸ Rebuild Progress tab**.
- **Who can see what:** share the sheet and the *GVP Survey Photos* folder only
  with the people SustainEco chooses. The form link itself needs the PIN.

## Project layout

```
src/
  App.jsx                  shell: PIN gate, tabs, offline sync
  components/
    PinGate.jsx            team PIN screen
    AppHeader.jsx          header, online/queued status, tabs
    SurveyForm.jsx         form state, validation, submit, duplicate check
    SurveyorSection.jsx    field 1
    VisitSection.jsx       fields 2–3
    LocationSection.jsx    fields 4–7
    LocationPicker.jsx     searchable list of the 144 points
    FindingsSection.jsx    fields 8–13
    ObservationsSection.jsx field 14
    PhotosSection.jsx      field 15
    SubmitBar.jsx  ConfirmDialog.jsx  SuccessOverlay.jsx  ProgressTab.jsx
    SectionCard.jsx  Field.jsx  YesNo.jsx  Icons.jsx
  lib/        api, config, datetime, photos, storage, validation
  data/locations.json      Annex A, bundled so the list works offline
apps-script/
  Code.gs                  the backend: PIN, sheet rows, photos, progress
  Locations.gs             Annex A seed for the Locations tab
```
