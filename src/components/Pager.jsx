import { useEffect, useMemo, useState } from 'react'

export const PAGE_SIZES = [25, 75, 100]

/**
 * Paging for any list. Give it the rows and it hands back the slice to show
 * plus everything <Pager /> needs. Changing the filters resets to page one:
 * pass whatever the filters are as `resetKey`.
 */
export function usePaging(rows, resetKey) {
  const [perPage, setPerPage] = useState(25)
  const [page, setPage] = useState(1)

  useEffect(() => { setPage(1) }, [resetKey, perPage])

  const pageCount = perPage ? Math.max(1, Math.ceil(rows.length / perPage)) : 1
  const current = Math.min(page, pageCount)
  const start = perPage ? (current - 1) * perPage : 0
  const shown = useMemo(
    () => (perPage ? rows.slice(start, start + perPage) : rows),
    [rows, perPage, start]
  )

  return {
    shown,
    start,
    pager: { perPage, setPerPage, page: current, setPage, pageCount, start, total: rows.length, shown: shown.length }
  }
}

/**
 * The page buttons: five slots, always, so nothing shifts as you page.
 * Three pages slide along under the current one and the gap sits on the far
 * side — near the start the last page hangs off the right, near the end the
 * first page hangs off the left. The gap always stands for pages it hides.
 *
 *   5 pages or fewer     1 2 3 4 5
 *   6 pages, page 1      1 2 3 … 6
 *   6 pages, page 3      2 3 4 … 6
 *   6 pages, page 5      1 … 4 5 6
 */
function pageList(current, count) {
  if (count <= 5) return Array.from({ length: count }, (_, i) => i + 1)
  if (current >= count - 2) return [1, 'gap-start', count - 2, count - 1, count]
  const first = Math.max(1, current - 1)
  return [first, first + 1, first + 2, 'gap-end', count]
}

export default function Pager({ perPage, setPerPage, page, setPage, pageCount, start, total, shown, noun = 'Entry', nounPlural = 'Entries' }) {
  if (!total) return null
  return (
    <div className="pager">
      <span className="range">
        {perPage ? `${start + 1}–${start + shown} of ${total}` : `All ${total}`}
        {` ${total === 1 ? noun : nounPlural}`}
      </span>

      <label className="perpage">
        <span>Show</span>
        <select value={perPage} onChange={e => setPerPage(Number(e.target.value))}>
          {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <span>per page</span>
      </label>

      {(
        <nav className="pagebtns" aria-label="Pages">
          <button type="button" className="pagebtn arrow"
            onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
            ‹
          </button>
          {pageList(page, pageCount).map(n => (
            typeof n === 'number' ? (
              <button key={n} type="button"
                className={`pagebtn${n === page ? ' on' : ''}`}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => setPage(n)}>
                {n}
              </button>
            ) : <span key={n} className="pagegap">…</span>
          ))}
          <button type="button" className="pagebtn arrow"
            onClick={() => setPage(page + 1)} disabled={page >= pageCount} aria-label="Next page">
            ›
          </button>
        </nav>
      )}
    </div>
  )
}
