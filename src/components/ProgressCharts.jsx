import { useMemo } from 'react'

/**
 * Week 1 against Week 2: overall, then zone by zone.
 *
 * Two series, so two fixed categorical hues — Week 1 green, Week 2 gold —
 * never swapped and never reused for anything else. Every bar carries its own
 * number, so the comparison never rests on colour alone.
 */

function Bars({ title, note, total, w1, w2 }) {
  const pct = n => (total ? (n / total) * 100 : 0)
  return (
    <div className="zrow">
      <div className="zhead">
        <span className="zname">{title}</span>
        {note && <span className="znote">{note}</span>}
      </div>

      {[['Week 1', w1, 'w1'], ['Week 2', w2, 'w2']].map(([label, done, cls]) => (
        <div className="zbar" key={cls} title={`${label}: ${done} of ${total} done in ${title}`}>
          <span className="zlabel">{label}</span>
          <span className="ztrack">
            <i className={cls} style={{ width: `${pct(done)}%` }} />
          </span>
          <span className="zval"><b>{done}</b>/{total}</span>
        </div>
      ))}
    </div>
  )
}

export default function ProgressCharts({ locations, progress }) {
  const { overall, zones } = useMemo(() => {
    const byZone = new Map()
    let w1 = 0, w2 = 0
    for (const l of locations) {
      const p = progress?.[l.no] || {}
      if (p.week1) w1++
      if (p.week2) w2++
      const z = l.zone || 'Unknown zone'
      const row = byZone.get(z) || { zone: z, total: 0, w1: 0, w2: 0 }
      row.total++
      if (p.week1) row.w1++
      if (p.week2) row.w2++
      byZone.set(z, row)
    }
    return {
      overall: { total: locations.length, w1, w2 },
      zones: [...byZone.values()].sort((a, b) => b.total - a.total)
    }
  }, [locations, progress])

  if (!locations.length) return null

  const behind = overall.w1 - overall.w2

  return (
    <section className="card">
      <div className="sec-head">
        <div className="num">%</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>Week 1 vs Week 2</h2>
          <p className="sub">How far each round has got, overall and by zone</p>
        </div>
      </div>

      <div className="legend">
        <span><i className="sw w1" /> Week 1</span>
        <span><i className="sw w2" /> Week 2</span>
        <span className="legnote">
          {behind === 0
            ? 'Both rounds are level.'
            : `Week ${behind > 0 ? '2' : '1'} is ${Math.abs(behind)} ${Math.abs(behind) === 1 ? 'point' : 'points'} behind.`}
        </span>
      </div>

      <div className="chart">
        <Bars title="All survey points" note={`${overall.total} points`}
          total={overall.total} w1={overall.w1} w2={overall.w2} />
        <div className="chart-split" />
        {zones.map(z => (
          <Bars key={z.zone} title={z.zone} note={`${z.total} ${z.total === 1 ? 'point' : 'points'}`}
            total={z.total} w1={z.w1} w2={z.w2} />
        ))}
      </div>
    </section>
  )
}
