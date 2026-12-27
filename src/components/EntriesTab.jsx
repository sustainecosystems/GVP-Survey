import { useCallback, useEffect, useMemo, useState } from 'react'
import AnswerCharts from './AnswerCharts.jsx'
import LoadingOverlay from './LoadingOverlay.jsx'
import { fetchEntries } from '../lib/api.js'
import Pager, { usePaging } from './Pager.jsx'
import { SearchIcon, RefreshIcon, AlertIcon, ClipboardIcon, CameraIcon, UploadIcon } from './Icons.jsx'

/** The answer columns, in the order they are asked on the form. */
const ANSWERS = [
  ['Waste accumulation', 'Waste'],
  ['Waste burning', 'Burning'],
  ['CCTV installed', 'CCTV'],
  ['CCTV working', 'CCTV working'],
  ['Visible change', 'Change'],
  ['Corrective action taken', 'Action taken']
]

/** Yes / No in colour, so a column can be read down at a glance. */
function Answer({ value }) {
  if (!value) return <span className="dash">—</span>
  const tone = value === 'Yes' ? 'y' : value === 'No' ? 'n' : 'm'
  return <span className={`ans ${tone}`}>{value}</span>
}

function Row({ entry, n }) {
  const listed = entry['Location type'] === 'Listed'
  const photos = [1, 2, 3, 4, 5].map(i => entry[`Photo ${i}`]).filter(Boolean)
  const place = entry['Locality or landmark'] || (listed ? '' : 'Additional location')

  return (
    <tr>
      <td className="num-col">{n}</td>
      <td>
        <b>{listed ? `GVP ${entry['GVP number']}` : 'Additional'}</b>
        <span className="sub2">{place}</span>
      </td>
      <td>
        {listed ? entry.Ward : '—'}
        {listed && entry.Zone ? <span className="sub2">{entry.Zone}</span> : null}
      </td>
      <td>
        <span className={`weekchip ${entry['Survey week'] === 'Week 2' ? 'w2' : 'w1'}`}>
          {entry['Survey week']}
        </span>
      </td>
      <td>{entry['Surveyor name']}</td>
      <td className="nowrap">
        {entry['Date of visit']}
        <span className="sub2">{entry['Time of visit']}</span>
      </td>
      {ANSWERS.map(([key]) => (
        <td key={key} className="mid"><Answer value={entry[key]} /></td>
      ))}
      <td className="coords">
        {entry.Latitude ? `${entry.Latitude}, ${entry.Longitude}` : '—'}
        {entry['Point shifted'] === 'Yes' && (
          <span className="sub2 shifted">shifted → {entry['New latitude']}, {entry['New longitude']}</span>
        )}
      </td>
      <td className="obs-col">{entry.Observations || <span className="dash">—</span>}</td>
      <td className="mid">
        {photos.length === 0 ? <span className="dash">—</span> : (
          <div className="photolinks">
            {photos.map((url, i) => (
              <a key={i} href={url} target="_blank" rel="noreferrer" title={`Photo ${i + 1}`}>
                <CameraIcon size={13} /> {i + 1}
              </a>
            ))}
          </div>
        )}
      </td>
    </tr>
  )
}

/** '27-12-2026' (as the sheet shows it) -> '2026-12-27', for comparing. */
function isoDate(display) {
  const m = String(display || '').match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/)
  if (m) return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
  const iso = String(display || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return iso ? iso[0] : ''
}

const BLANK_FILTERS = { q: '', from: '', to: '', week: '', surveyor: '', ward: '', burning: '' }

/** The sheet's Entries tab, read back into the app as a table. */
export default function EntriesTab({ online }) {
  const [state, setState] = useState({ loading: true, entries: [], total: 0, error: '' })
  const [f, setF] = useState(BLANK_FILTERS)
  const put = (k, v) => setF(prev => ({ ...prev, [k]: v }))
  const [pdfBusy, setPdfBusy] = useState(false)

  const load = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: '' }))
    try {
      const data = await fetchEntries(200)
      setState({ loading: false, entries: data.entries || [], total: data.total || 0, error: '' })
    } catch (err) {
      setState(s => ({ ...s, loading: false, error: err.message || 'The entries could not be loaded.' }))
    }
  }, [])

  useEffect(() => { load() }, [load])

  // The lists offered in the dropdowns come from the entries themselves,
  // so they only ever show names that are really in the sheet.
  const surveyors = useMemo(
    () => [...new Set(state.entries.map(e => e['Surveyor name']).filter(Boolean))].sort(),
    [state.entries]
  )
  const wards = useMemo(
    () => [...new Set(state.entries.map(e => e.Ward).filter(Boolean))].sort(),
    [state.entries]
  )

  const rows = useMemo(() => {
    const needle = f.q.trim().toLowerCase()
    return state.entries.filter(e => {
      if (needle && !Object.keys(e).some(k => k !== 'Entry ID' && String(e[k]).toLowerCase().includes(needle))) return false
      const day = isoDate(e['Date of visit'])
      if (f.from && (!day || day < f.from)) return false
      if (f.to && (!day || day > f.to)) return false
      if (f.week && e['Survey week'] !== f.week) return false
      if (f.surveyor && e['Surveyor name'] !== f.surveyor) return false
      if (f.ward && e.Ward !== f.ward) return false
      if (f.burning && e['Waste burning'] !== f.burning) return false
      return true
    })
  }, [f, state.entries])

  const filtering = Object.keys(BLANK_FILTERS).some(k => f[k] !== '')

  const filterLine = [
    f.q && `search "${f.q}"`,
    f.from && `from ${f.from}`,
    f.to && `to ${f.to}`,
    f.week,
    f.surveyor && `surveyor ${f.surveyor}`,
    f.ward && `${f.ward} ward`,
    f.burning && `burning ${f.burning}`
  ].filter(Boolean).join(', ')

  async function savePdf() {
    setPdfBusy(true)
    try {
      // Loaded only on demand, so the form itself stays small on mobile data.
      const { downloadEntriesPdf } = await import('../lib/pdf.js')
      await downloadEntriesPdf(rows, { filters: filterLine, total: state.total })
    }
    finally { setPdfBusy(false) }
  }

  const { shown, start, pager } = usePaging(rows, JSON.stringify(f))

  // While the first read is in flight there is nothing to show yet, so the
  // whole tab is just a loader in the middle of the screen.
  if (state.loading && state.entries.length === 0 && !state.error) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <span className="big-spinner" />
        <p>Reading the entries from the sheet…</p>
      </div>
    )
  }

  return (
    <div className="shell wide">
      <LoadingOverlay open={state.loading} title="Reading the sheet…" subtitle="Fetching the entries." />
      <section className="card">
        <div className="sec-head">
          <div className="num"><ClipboardIcon size={15} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>Entries</h2>
            <p className="sub">
              {state.loading ? 'Reading the sheet…'
                : `${state.total} in the sheet${state.total > state.entries.length ? `, showing the latest ${state.entries.length}` : ''}`}
            </p>
          </div>
          <div className="headbtns">
            <button type="button" className="btn small ghost" onClick={savePdf}
              disabled={pdfBusy || state.loading || rows.length === 0}
              title="Download what the table is showing as a PDF">
              <UploadIcon size={16} style={{ transform: 'rotate(180deg)' }} />
              {pdfBusy ? 'Preparing…' : 'Download PDF'}
            </button>
            <button type="button" className="btn small ghost" onClick={load} disabled={state.loading}>
              <RefreshIcon size={16} /> {state.loading ? 'Loading…' : 'Refresh'}
            </button>
          </div>
        </div>

        {state.entries.length > 0 && (
          <>
            <div className="srch">
              <SearchIcon size={18} />
              <input type="search" placeholder="Search surveyor, locality, ward, week or answer"
                value={f.q} onChange={e => put('q', e.target.value)} />
            </div>

            <div className="filters">
              <label>
                <span>From date</span>
                <input type="date" value={f.from} onChange={e => put('from', e.target.value)} />
              </label>
              <label>
                <span>To date</span>
                <input type="date" value={f.to} onChange={e => put('to', e.target.value)} />
              </label>
              <label>
                <span>Week</span>
                <select value={f.week} onChange={e => put('week', e.target.value)}>
                  <option value="">All weeks</option>
                  <option value="Week 1">Week 1</option>
                  <option value="Week 2">Week 2</option>
                </select>
              </label>
              <label>
                <span>Surveyor</span>
                <select value={f.surveyor} onChange={e => put('surveyor', e.target.value)}>
                  <option value="">Everyone</option>
                  {surveyors.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <label>
                <span>Ward</span>
                <select value={f.ward} onChange={e => put('ward', e.target.value)}>
                  <option value="">All wards</option>
                  {wards.map(w => <option key={w} value={w}>{w}</option>)}
                </select>
              </label>
              <label>
                <span>Burning</span>
                <select value={f.burning} onChange={e => put('burning', e.target.value)}>
                  <option value="">Either</option>
                  <option value="Yes">Burning: Yes</option>
                  <option value="No">Burning: No</option>
                </select>
              </label>
            </div>

            {filtering && (
              <div className="filterbar">
                <span>
                  Showing <b>{rows.length}</b> of {state.entries.length}
                  {rows.length === 1 ? ' entry' : ' entries'}.
                </span>
                <button type="button" className="linkbtn" onClick={() => setF(BLANK_FILTERS)}>
                  Clear all filters
                </button>
              </div>
            )}
          </>
        )}

        {state.error && (
          <div className="banner err" role="alert">
            <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
            <span><b>Could not read the entries</b>{state.error}</span>
          </div>
        )}

        {!state.loading && !state.error && state.entries.length === 0 && (
          <div className="nodata">
            <ClipboardIcon size={34} />
            <h3>No data yet</h3>
            <p>
              Nothing has been submitted. The first entry you save will appear here,
              and as a row in the sheet{online ? '' : ' once this phone is back online'}.
            </p>
          </div>
        )}

        {rows.length > 0 && <AnswerCharts rows={rows} />}

        {rows.length > 0 && (
          <>
            <div className="tablewrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="num-col">#</th>
                    <th>Location</th>
                    <th>Ward / Zone</th>
                    <th>Week</th>
                    <th>Surveyor</th>
                    <th>Visited</th>
                    {ANSWERS.map(([key, label]) => <th key={key} className="mid">{label}</th>)}
                    <th>Coordinates</th>
                    <th>Observations</th>
                    <th className="mid">Photos</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((e, i) => (
                    <Row key={e['Entry ID'] || e._row} entry={e} n={rows.length - start - i} />
                  ))}
                </tbody>
              </table>
            </div>

            <Pager {...pager} />
          </>
        )}

        {!state.loading && state.entries.length > 0 && rows.length === 0 && (
          <p className="empty">No entry matches these filters.</p>
        )}
      </section>
    </div>
  )
}
