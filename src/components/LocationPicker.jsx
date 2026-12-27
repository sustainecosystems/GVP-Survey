import { useEffect, useMemo, useRef, useState } from 'react'
import { SearchIcon, CheckIcon } from './Icons.jsx'
import Portal from './Portal.jsx'

/**
 * Searchable list of the 144 points. Names repeat (16 points are called
 * Mundka), so every row carries the GVP number, locality, ward and
 * coordinates. Points already surveyed in the chosen week are marked.
 */
export default function LocationPicker({ open, onClose, locations, progress, week, selectedNo, onPick }) {
  const [q, setQ] = useState('')
  const searchRef = useRef(null)

  useEffect(() => {
    if (open) {
      setQ('')
      setTimeout(() => searchRef.current?.focus(), 120)
      const onKey = e => e.key === 'Escape' && onClose()
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
      return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
    }
  }, [open, onClose])

  const weekKey = week === 'Week 2' ? 'week2' : 'week1'

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return locations
    return locations.filter(l =>
      String(l.no) === needle ||
      `gvp ${l.no}`.includes(needle) ||
      l.locality.toLowerCase().includes(needle) ||
      l.ward.toLowerCase().includes(needle) ||
      l.zone.toLowerCase().includes(needle) ||
      (l.type || '').toLowerCase().includes(needle)
    )
  }, [q, locations])

  if (!open) return null

  return (
    <Portal>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Choose a location">
        <header>
          <div className="grab" />
          <h3>Choose a location · {locations.length} points</h3>
          <div className="srch">
            <SearchIcon size={18} />
            <input
              ref={searchRef}
              type="search"
              placeholder="Search GVP number, locality, ward or zone"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>
        </header>

        <div className="list">
          {results.length === 0 && <p className="empty">No location matches “{q}”.</p>}
          {results.map(l => {
            const done = progress?.[l.no]?.[weekKey]
            return (
              <button
                type="button"
                key={l.no}
                className={`loc-row${done ? ' done' : ''}`}
                onClick={() => { onPick(l); onClose() }}
              >
                <span className="gvp">{l.no}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="n1">
                    {l.locality}
                    {done && <span className="tag done">{week} done</span>}
                    {!done && l.type && <span className="tag type">{l.type}</span>}
                  </span>
                  <span className="n2">
                    {l.ward} ward · {l.zone} · {l.lat.toFixed(6)}, {l.lng.toFixed(6)}
                  </span>
                </span>
                {selectedNo === l.no && <CheckIcon size={18} style={{ color: 'var(--green-600)' }} />}
              </button>
            )
          })}
        </div>
      </div>
    </Portal>
  )
}
