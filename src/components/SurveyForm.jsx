import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SurveyorSection from './SurveyorSection.jsx'
import VisitSection from './VisitSection.jsx'
import LocationSection from './LocationSection.jsx'
import FindingsSection from './FindingsSection.jsx'
import ObservationsSection from './ObservationsSection.jsx'
import PhotosSection from './PhotosSection.jsx'
import SubmitBar from './SubmitBar.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import SuccessOverlay from './SuccessOverlay.jsx'
import LoadingOverlay from './LoadingOverlay.jsx'
import { AlertIcon, CloudOffIcon } from './Icons.jsx'
import { STORAGE } from '../lib/config.js'
import { load, save, remove } from '../lib/storage.js'
import { nowInIndia, toDateInput, toTimeInput, weekForDate } from '../lib/datetime.js'
import { validate, showVisibleChange, FIELD_LABELS } from '../lib/validation.js'
import { submitEntry, enqueue, ApiError } from '../lib/api.js'

function newEntryId() {
  const rand = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return rand
}

export function blankForm(surveyorName = '') {
  const now = nowInIndia()
  const visitDate = toDateInput(now)
  return {
    entryId: newEntryId(),
    surveyorName,
    visitDate,
    visitTime: toTimeInput(now),
    dateTimeEdited: false,
    surveyWeek: weekForDate(visitDate),
    weekEdited: false,
    locationType: 'Listed',   // the form opens on the listed-points tab
    gvpNo: null, locality: '', ward: '', zone: '', locationCategory: '',
    lat: '', lng: '',
    pointShifted: '', newLat: '', newLng: '',
    placeName: '',
    wasteAccumulation: '', wasteBurning: '', cctvInstalled: '', cctvWorking: '',
    visibleChange: '', correctiveAction: '',
    observations: '',
    photos: []
  }
}

export default function SurveyForm({ locations, progress, onSaved, online }) {
  const [form, setForm] = useState(() => {
    // A draft kept from an older version can be missing newer fields, so it
    // is laid over a blank form rather than used on its own.
    const draft = load(STORAGE.draft, null)
    const blank = blankForm()
    if (!draft) return blank
    // The name is never restored: whoever picks up the phone types their own,
    // and an untouched date and time go back to the clock rather than to
    // whenever the draft happened to be saved.
    return {
      ...blank,
      ...draft,
      surveyorName: '',
      locationType: draft.locationType || blank.locationType,
      visitDate: draft.dateTimeEdited ? draft.visitDate : blank.visitDate,
      visitTime: draft.dateTimeEdited ? draft.visitTime : blank.visitTime
    }
  })
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [serverError, setServerError] = useState('')
  const [confirmDup, setConfirmDup] = useState(false)
  const [result, setResult] = useState(null)
  const topRef = useRef(null)

  const set = useCallback(patch => {
    setForm(f => {
      // Switching Listed <-> Additional must not leave the other one's
      // coordinates or answers behind.
      if (patch.locationType && patch.locationType !== f.locationType) {
        patch = {
          ...patch,
          gvpNo: null, locality: '', ward: '', zone: '', locationCategory: '',
          lat: '', lng: '', pointShifted: '', newLat: '', newLng: '', placeName: ''
        }
      }
      return { ...f, ...patch }
    })
    setServerError('')
  }, [])

  // Keep a draft, so a dropped connection or a closed tab loses nothing.
  useEffect(() => { save(STORAGE.draft, form) }, [form])

  // Until the surveyor edits them, the date and time shown follow the clock,
  // so the form never displays a time that has already gone by.
  useEffect(() => {
    if (form.dateTimeEdited) return
    const tick = () => {
      const now = nowInIndia()
      const date = toDateInput(now)
      const time = toTimeInput(now)
      setForm(f => (f.dateTimeEdited || (f.visitDate === date && f.visitTime === time)
        ? f
        : { ...f, visitDate: date, visitTime: time }))
    }
    tick()
    const id = setInterval(tick, 15000)
    return () => clearInterval(id)
  }, [form.dateTimeEdited])

  // The week follows the visit date until the surveyor sets it themselves.
  useEffect(() => {
    if (!form.weekEdited) {
      const w = weekForDate(form.visitDate)
      if (w !== form.surveyWeek) setForm(f => ({ ...f, surveyWeek: w }))
    }
  }, [form.visitDate, form.weekEdited, form.surveyWeek])

  // Week 2 only question: drop the answer if the entry stops being Week 2.
  useEffect(() => {
    if (!showVisibleChange(form) && form.visibleChange) setForm(f => ({ ...f, visibleChange: '' }))
  }, [form.surveyWeek, form.locationType]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (submitted) setErrors(validate(form)) }, [form, submitted])

  const weekKey = form.surveyWeek === 'Week 2' ? 'week2' : 'week1'
  const isDuplicate = form.locationType === 'Listed' && form.gvpNo && progress?.[form.gvpNo]?.[weekKey]
  const duplicateWarning = isDuplicate
    ? ` — GVP ${form.gvpNo} already has an entry for ${form.surveyWeek}. Submit again only if you are sure this is a second, intended visit.`
    : ''

  function resetToNow() {
    const now = nowInIndia()
    set({ visitDate: toDateInput(now), visitTime: toTimeInput(now), dateTimeEdited: false })
  }

  function handleSubmit() {
    setSubmitted(true)
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length) {
      const first = document.querySelector('.invalid, .seg.invalid')
      ;(first || topRef.current)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (isDuplicate) { setConfirmDup(true); return }
    send()
  }

  async function send() {
    setConfirmDup(false)
    setBusy(true); setServerError(''); setStatus('Saving…')
    // The date and time follow the clock unless the surveyor edited them.
    const now = nowInIndia()
    const entry = {
      ...form,
      visitDate: form.dateTimeEdited ? form.visitDate : toDateInput(now),
      visitTime: form.dateTimeEdited ? form.visitTime : toTimeInput(now),
      dateTimeEdited: form.dateTimeEdited,
      submittedAtClient: new Date().toISOString()
    }
    try {
      if (entry.photos.length) setStatus(`Uploading ${entry.photos.length} photo${entry.photos.length > 1 ? 's' : ''}…`)
      const res = await submitEntry(entry)
      finish(entry, { queued: false, server: res })
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        enqueue(entry)                      // retried later, same entryId, no duplicate row
        finish(entry, { queued: true })
      } else {
        setServerError(err.message || 'The entry could not be saved.')
        setBusy(false)
      }
    }
  }

  function finish(entry, meta) {
    setBusy(false); setStatus('')
    setResult({ entry, ...meta })
    remove(STORAGE.draft)
    // The entry is safe now, so empty the form straight away. Behind the
    // overlay the next one is already blank — nothing is left to resend.
    setSubmitted(false)
    setErrors({})
    setForm(blankForm())   // including the name: the next entry may be someone else's
    onSaved?.(entry, meta)
  }

  function nextEntry() {
    setResult(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const errorCount = submitted ? Object.keys(errors).length : 0
  const missingList = useMemo(
    () => Object.keys(errors).map(k => FIELD_LABELS[k]).filter(Boolean).join(', '),
    [errors]
  )

  return (
    <div className="shell" ref={topRef}>
      {!online && (
        <div className="banner warn" style={{ marginTop: 14 }}>
          <CloudOffIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span><b>No connection</b>Fill the entry as usual. It is kept on this phone and sent as soon as you have signal.</span>
        </div>
      )}

      <SurveyorSection value={form.surveyorName} onChange={v => set({ surveyorName: v })} error={errors.surveyorName} />

      <VisitSection form={form} set={set} errors={errors} autoFilled={!form.dateTimeEdited} onResetToNow={resetToNow} />

      <LocationSection
        form={form} set={set} errors={errors}
        locations={locations} progress={progress}
        duplicateWarning={duplicateWarning}
      />

      {form.locationType && (
        <>
          <FindingsSection form={form} set={set} errors={errors} />
          <ObservationsSection value={form.observations} onChange={v => set({ observations: v })} />
          <PhotosSection photos={form.photos} onChange={photos => set({ photos })} error={errors.photos} />
        </>
      )}

      {!form.locationType && (
        <div className="banner info">
          <span>Choose <b>From the list</b> or <b>Additional location</b> above to see the rest of the questions.</span>
        </div>
      )}

      {serverError && (
        <div className="banner err">
          <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span><b>Not saved</b>{serverError}</span>
        </div>
      )}

      {errorCount > 0 && missingList && (
        <div className="banner err">
          <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span><b>Still needed</b>{missingList}.</span>
        </div>
      )}

      <SubmitBar busy={busy} onSubmit={handleSubmit} errorCount={errorCount} status={status} />

      <ConfirmDialog
        open={confirmDup}
        title={`GVP ${form.gvpNo} is already done for ${form.surveyWeek}`}
        body="Each listed location needs one entry per week. Save this as a second entry only if you meant to visit it again."
        confirmLabel="Yes, save it anyway"
        onConfirm={send}
        onCancel={() => setConfirmDup(false)}
      />

      <LoadingOverlay
        open={busy}
        title={status || 'Saving…'}
        subtitle={form.photos.length
          ? `Sending the entry and ${form.photos.length} photo${form.photos.length > 1 ? 's' : ''} to the sheet.`
          : 'Sending the entry to the sheet.'}
        note="Keep this page open — it only takes a moment."
      />

      <SuccessOverlay result={result} onNext={nextEntry} />
    </div>
  )
}
