import { useMemo } from 'react'

/**
 * Where the survey points stand, as one whole split four ways.
 *
 * The four hues are fixed to the four states and never reordered; the ring
 * order keeps neighbouring slices far apart for colour-blind readers, every
 * slice prints its own share, and the legend repeats the name and the count,
 * so nothing here has to be read by colour alone.
 */
const SLICES = [
  { key: 'both', label: 'Both weeks done', color: '#008a17' },
  { key: 'w2', label: 'Week 2 only', color: '#257de0' },
  { key: 'w1', label: 'Week 1 only', color: '#f2a600' },
  { key: 'none', label: 'Not started', color: '#c3cfca' }
]

const R = 92
const C = 110                     // centre of the 220×220 box

function arc(fromPct, toPct) {
  const point = pct => {
    const a = 2 * Math.PI * (pct - 0.25)
    return [C + R * Math.cos(a), C + R * Math.sin(a)]
  }
  const [x1, y1] = point(fromPct)
  const [x2, y2] = point(toPct)
  const big = toPct - fromPct > 0.5 ? 1 : 0
  return `M ${C} ${C} L ${x1} ${y1} A ${R} ${R} 0 ${big} 1 ${x2} ${y2} Z`
}

function labelAt(midPct) {
  const a = 2 * Math.PI * (midPct - 0.25)
  return [C + R * 0.64 * Math.cos(a), C + R * 0.64 * Math.sin(a)]
}

export default function StatusPie({ locations, progress }) {
  const { counts, total } = useMemo(() => {
    const c = { both: 0, w1: 0, w2: 0, none: 0 }
    for (const l of locations) {
      const p = progress?.[l.no] || {}
      if (p.week1 && p.week2) c.both++
      else if (p.week1) c.w1++
      else if (p.week2) c.w2++
      else c.none++
    }
    return { counts: c, total: locations.length }
  }, [locations, progress])

  if (!total) return null

  const parts = SLICES.map(s => ({ ...s, value: counts[s.key], share: counts[s.key] / total }))

  // One full slice must still draw as a circle, not a zero-length arc.
  const whole = parts.find(p => p.value === total)

  let cursor = 0
  const drawn = parts.filter(p => p.value > 0).map(p => {
    const from = cursor
    cursor += p.share
    return { ...p, from, to: cursor, mid: from + p.share / 2 }
  })

  return (
    <section className="card">
      <div className="sec-head">
        <div className="num">◴</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>Where the {total} points stand</h2>
          <p className="sub">Each point counted once, by how many of its two visits are in</p>
        </div>
      </div>

      <div className="pie-wrap">
        <svg viewBox="0 0 220 220" className="pie" role="img"
          aria-label={parts.map(p => `${p.label}: ${p.value} of ${total}`).join('. ')}>
          {whole ? (
            <circle cx={C} cy={C} r={R} fill={whole.color} />
          ) : (
            drawn.map(p => (
              <path key={p.key} d={arc(p.from, p.to)} fill={p.color} stroke="#fff" strokeWidth="2">
                <title>{`${p.label}: ${p.value} of ${total} (${Math.round(p.share * 100)}%)`}</title>
              </path>
            ))
          )}
          {!whole && drawn.filter(p => p.share >= 0.05).map(p => {
            const [x, y] = labelAt(p.mid)
            return (
              <text key={p.key} x={x} y={y} className="pie-pct"
                textAnchor="middle" dominantBaseline="middle">
                {(p.share * 100).toFixed(1)}%
              </text>
            )
          })}
        </svg>

        <ul className="pie-legend">
          {parts.map(p => (
            <li key={p.key}>
              <i className="sw" style={{ background: p.color }} />
              <span className="pl-name">{p.label}</span>
              <span className="pl-val"><b>{p.value}</b> · {(p.share * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
