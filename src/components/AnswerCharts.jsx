import { useMemo } from 'react'

/**
 * Two charts over whatever entries are on screen (the filters apply):
 *   1. waste accumulation vs waste burning
 *   2. CCTV installed vs CCTV working
 *
 * One segmented bar per question, each bar the entries that answered it.
 * Colours are categorical, not good/bad: "Yes" to burning is bad news while
 * "Yes" to CCTV is good, so a green/red reading would mislead. Every segment
 * carries its count in text, so the bars never have to be read by colour.
 */

const ANSWERS = [
  { key: 'Yes', slot: 1 },
  { key: 'No', slot: 2 },
  { key: 'Cannot tell', slot: 3 }
]

function tally(rows, field) {
  const counts = { Yes: 0, No: 0, 'Cannot tell': 0 }
  let answered = 0
  for (const r of rows) {
    const v = String(r[field] || '').trim()
    if (counts[v] === undefined) continue
    counts[v]++
    answered++
  }
  return { counts, answered }
}

function Bar({ label, field, rows, note }) {
  const { counts, answered } = useMemo(() => tally(rows, field), [rows, field])
  const parts = ANSWERS.filter(a => counts[a.key] > 0)

  return (
    <div className="chartrow">
      <div className="chartlabel">
        <span>{label}</span>
        <span className="n">{answered ? `${answered} answered` : 'not answered yet'}</span>
      </div>

      <div className="segbar" role="img"
        aria-label={`${label}: ${parts.map(p => `${counts[p.key]} ${p.key}`).join(', ') || 'no answers'}`}>
        {answered === 0
          ? <div className="seg empty" />
          : parts.map(p => (
              <div
                key={p.key}
                className={`seg s${p.slot}`}
                style={{ width: `${(counts[p.key] / answered) * 100}%` }}
                title={`${p.key}: ${counts[p.key]} of ${answered} (${Math.round((counts[p.key] / answered) * 100)}%)`}
              />
            ))}
      </div>

      <div className="chartvals">
        {parts.length === 0 && <span className="muted">—</span>}
        {parts.map(p => (
          <span key={p.key} className="val">
            <i className={`sw s${p.slot}`} />{p.key} <b>{counts[p.key]}</b>
            <span className="pc">({Math.round((counts[p.key] / answered) * 100)}%)</span>
          </span>
        ))}
        {note && <span className="muted note">{note}</span>}
      </div>
    </div>
  )
}

function ChartCard({ title, subtitle, children }) {
  return (
    <section className="chartcard">
      <header>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </header>
      {children}
    </section>
  )
}

export default function AnswerCharts({ rows }) {
  const noCctv = useMemo(
    () => rows.filter(r => String(r['CCTV installed'] || '').trim() === 'No').length,
    [rows]
  )

  return (
    <div className="charts">
      <ChartCard title="Waste at the point" subtitle={`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} shown`}>
        <Bar label="Waste accumulation" field="Waste accumulation" rows={rows} />
        <Bar label="Waste burning" field="Waste burning" rows={rows} />
      </ChartCard>

      <ChartCard title="CCTV" subtitle={`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} shown`}>
        <Bar label="CCTV installed" field="CCTV installed" rows={rows} />
        <Bar
          label="CCTV working"
          field="CCTV working"
          rows={rows}
          note={noCctv ? `${noCctv} ${noCctv === 1 ? 'point has' : 'points have'} no CCTV` : ''}
        />
      </ChartCard>
    </div>
  )
}
