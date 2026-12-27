import { useCallback, useEffect, useState } from 'react'
import PinGate from './components/PinGate.jsx'
import AppHeader from './components/AppHeader.jsx'
import SurveyForm from './components/SurveyForm.jsx'
import ProgressTab from './components/ProgressTab.jsx'
import EntriesTab from './components/EntriesTab.jsx'
import ConfirmDialog from './components/ConfirmDialog.jsx'
import { AlertIcon } from './components/Icons.jsx'
import bundledLocations from './data/locations.json'
import { STORAGE, PREVIEW_MODE } from './lib/config.js'
import { load, save } from './lib/storage.js'
import { getToken, setToken, signOut, fetchBootstrap, fetchProgress, flushQueue, queuedEntries } from './lib/api.js'
import { downloadCsv, localEntries } from './lib/localBackend.js'

export default function App() {
  const [unlocked, setUnlocked] = useState(() => Boolean(getToken()))
  // The open tab survives a refresh, so a reload does not throw the
  // surveyor back to the form.
  const [tab, setTab] = useState(() => load(STORAGE.tab, 'form') || 'form')
  const openTab = useCallback(t => { setTab(t); save(STORAGE.tab, t) }, [])
  const [online, setOnline] = useState(navigator.onLine)
  const [pending, setPending] = useState(() => queuedEntries().length)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [confirmLock, setConfirmLock] = useState(false)

  // SustainEco can edit the location list in the sheet; the app takes it from
  // there and falls back to the bundled copy of Annex A when offline.
  const [locations, setLocations] = useState(() => load(STORAGE.locations, null) || bundledLocations)
  const [progress, setProgress] = useState(() => load(STORAGE.progress, {}) || {})

  const refresh = useCallback(async ({ silent = true } = {}) => {
    if (!getToken()) return
    setLoading(true)
    try {
      const data = await fetchBootstrap()
      if (Array.isArray(data.locations) && data.locations.length) {
        setLocations(data.locations); save(STORAGE.locations, data.locations)
      }
      if (data.progress) { setProgress(data.progress); save(STORAGE.progress, data.progress) }
      setNotice('')
    } catch (e) {
      if (e.status === 401) { setToken(null); setUnlocked(false) }
      else if (!silent) setNotice(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (unlocked) refresh() }, [unlocked, refresh])

  // Online / offline, and sending anything the phone held on to.
  useEffect(() => {
    const sync = async () => {
      setOnline(navigator.onLine)
      if (!navigator.onLine || !getToken() || !queuedEntries().length) return
      try {
        const { sent } = await flushQueue()
        setPending(queuedEntries().length)
        if (sent) { setNotice(`${sent} saved ${sent === 1 ? 'entry' : 'entries'} sent to the sheet.`); refresh() }
      } catch (e) { if (e.status === 401) { setToken(null); setUnlocked(false) } }
    }
    sync()
    const id = setInterval(sync, 30000)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', sync)
    window.addEventListener('offline', goOffline)
    return () => {
      clearInterval(id)
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', goOffline)
    }
  }, [refresh])

  function lock() {
    setConfirmLock(false)
    signOut()
    setUnlocked(false)
    setNotice('')
  }

  function handleSaved(entry, meta) {
    setPending(queuedEntries().length)
    if (entry.locationType === 'Listed' && entry.gvpNo) {
      const key = entry.surveyWeek === 'Week 2' ? 'week2' : 'week1'
      setProgress(p => {
        const next = { ...p, [entry.gvpNo]: { ...(p[entry.gvpNo] || {}), [key]: true } }
        save(STORAGE.progress, next)
        return next
      })
    }
    if (!meta.queued) setTimeout(() => fetchProgress().then(d => {
      if (d.progress) { setProgress(d.progress); save(STORAGE.progress, d.progress) }
    }).catch(() => {}), 1200)
  }

  if (!unlocked) return <PinGate onUnlock={() => { setUnlocked(true); openTab('form') }} />

  return (
    <>
      <AppHeader
        tab={tab} onTab={openTab} online={online} pending={pending}
        onLock={() => (pending > 0 ? setConfirmLock(true) : lock())}
      />

      <ConfirmDialog
        open={confirmLock}
        title={`${pending} ${pending === 1 ? 'entry is' : 'entries are'} still waiting to be sent`}
        body="They stay on this phone and go to the sheet as soon as there is signal — locking does not lose them. The next person will need the PIN."
        confirmLabel="Lock anyway"
        onConfirm={lock}
        onCancel={() => setConfirmLock(false)}
      />

      {PREVIEW_MODE && (
        <div className="shell">
          <div className="banner warn" style={{ marginTop: 14 }}>
            <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
            <span>
              <b>Preview mode — the sheet is not connected yet</b>
              Everything works, but entries stay on this phone instead of going to the sheet.
              Download them any time from the Progress tab. Run <code>npm run setup:backend</code> to connect the sheet.
            </span>
          </div>
        </div>
      )}

      {notice && (
        <div className="shell">
          <div className="banner info" style={{ marginTop: 14 }}>
            <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
            <span>{notice}</span>
          </div>
        </div>
      )}

      {tab === 'form' && <SurveyForm locations={locations} progress={progress} online={online} onSaved={handleSaved} />}
      {tab === 'entries' && <EntriesTab online={online} />}
      {tab === 'progress' && (
        <ProgressTab
            locations={locations}
            progress={progress}
            loading={loading}
            onRefresh={() => refresh({ silent: false })}
            preview={PREVIEW_MODE}
            localCount={PREVIEW_MODE ? localEntries().length : 0}
          onDownload={downloadCsv}
        />
      )}
    </>
  )
}
