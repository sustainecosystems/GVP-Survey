import { useMemo, useState } from 'react'
import LoadingOverlay from './LoadingOverlay.jsx'
import Pager, { usePaging } from './Pager.jsx'
import ProgressCharts from './ProgressCharts.jsx'
import StatusPie from './StatusPie.jsx'
import { SearchIcon, RefreshIcon, UploadIcon } from './Icons.jsx'

function Stat({ label, done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="stat">
      <div className="lbl">{label}</div>
      <div className="n">{done} <small>of {total}</small></div>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
    </div>
  )
}

/** Mirrors the Progress tab of the sheet: every point, Week 1 and Week 2. */
export default function ProgressTab({ locations, progress, loading, onRefresh, preview, localCount = 0, onDownload }) {
  const [q, setQ] = useState('')
  const [only, setOnly] = useState('all')

  const totals = useMemo(() => {
    let w1 = 0, w2 = 0
    for (const l of locations) {
      if (progress?.[l.no]?.week1) w1++
      if (progress?.[l.no]?.week2) w2++
    }
    return { w1, w2, total: locations.length }
  }, [locations, progress])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return locations.filter(l => {
      const p = progress?.[l.no] || {}
      if (only === 'pending' && p.week1 && p.week2) return false
      if (only === 'done' && !(p.week1 && p.week2)) return false
      if (!needle) return true
      return String(l.no) === needle || l.locality.toLowerCase().includes(needle) ||
        l.ward.toLowerCase().includes(needle) || l.zone.toLowerCase().includes(needle)
    })
  }, [locations, progress, q, only])

  const { shown, pager } = usePaging(rows, `${q}|${only}`)

  return (
    <div className="shell">
      <LoadingOverlay open={loading} title="Refreshing…" subtitle="Reading the latest progress from the sheet." />
      <div className="stat-row" style={{ marginTop: 14 }}>
        <Stat label="Week 1" done={totals.w1} total={totals.total} />
        <Stat label="Week 2" done={totals.w2} total={totals.total} />
      </div>

      <StatusPie locations={locations} progress={progress} />

      <ProgressCharts locations={locations} progress={progress} />

      {preview && (
        <section className="card">
          <div className="sec-head">
            <div className="num">!</div>
            <div>
              <h2>Entries on this phone</h2>
              <p className="sub">{localCount} saved here while the sheet is not connected</p>
            </div>
          </div>
          <button type="button" className="btn ghost" onClick={onDownload} disabled={!localCount}>
            <UploadIcon size={18} style={{ transform: 'rotate(180deg)' }} /> Download entries (.csv, opens in Excel)
          </button>
          <p className="hint">
            Same columns as the sheet. Photos are not kept here — the file names are recorded instead.
            Once the sheet is connected, new entries go straight to it with the photos.
          </p>
        </section>
      )}

      <section className="card">
        <div className="sec-head">
          <div className="num">144</div>
          <div style={{ flex: 1 }}>
            <h2>All survey points</h2>
            <p className="sub">{totals.w1 + totals.w2} of {totals.total * 2} entries recorded</p>
          </div>
          <button type="button" className="btn small ghost" onClick={onRefresh} disabled={loading}>
            <RefreshIcon size={16} /> {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        <div className="srch" style={{ marginBottom: 12 }}>
          <SearchIcon size={18} />
          <input type="search" placeholder="Search locality, ward, zone or GVP number"
            value={q} onChange={e => setQ(e.target.value)} />
        </div>

        <div className="seg" style={{ marginBottom: 14 }}>
          {[['all', 'All'], ['pending', 'Still to do'], ['done', 'Both done']].map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="progressFilter" value={v} checked={only === v} onChange={() => setOnly(v)} />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {loading && !Object.keys(progress || {}).length ? (
          <div style={{ display: 'grid', gap: 10 }}>{Array.from({ length: 8 }).map((_, i) => <div className="skel" key={i} />)}</div>
        ) : (
          <>
          <div style={{ overflowX: 'auto' }}>
            <table className="ptable">
              <thead>
                <tr><th>GVP</th><th>Locality / ward</th><th className="c">Week 1</th><th className="c">Week 2</th></tr>
              </thead>
              <tbody>
                {shown.map(l => {
                  const p = progress?.[l.no] || {}
                  return (
                    <tr key={l.no}>
                      <td style={{ fontWeight: 700, color: 'var(--green-700)' }}>{l.no}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{l.locality}</div>
                        <div style={{ color: 'var(--muted)', fontSize: 12.5 }}>{l.ward} · {l.zone}</div>
                      </td>
                      <td className="c"><span className={`pill ${p.week1 ? 'y' : 'n'}`}>{p.week1 ? 'Yes' : 'No'}</span></td>
                      <td className="c"><span className={`pill ${p.week2 ? 'y' : 'n'}`}>{p.week2 ? 'Yes' : 'No'}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="empty">Nothing matches that filter.</p>}
          </div>
          <Pager {...pager} noun="Point" nounPlural="Points" />
          </>
        )}
      </section>
    </div>
  )
}
