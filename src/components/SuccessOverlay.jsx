import { prettyDateTime } from '../lib/datetime.js'
import Portal from './Portal.jsx'

export default function SuccessOverlay({ result, onNext }) {
  if (!result) return null
  const { entry, queued } = result
  return (
    <Portal>
    <div className="done-wrap">
      <div className="done-card">
        <div className="tick">
          <svg width="40" height="40" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7" /></svg>
        </div>
        <h2>{queued ? 'Saved on this phone' : 'Entry saved'}</h2>
        <p>
          {queued
            ? 'There was no connection. It will be sent automatically — it will not create a second row.'
            : 'The row is in the sheet, with the photos linked.'}
        </p>
        <div style={{ marginBottom: 20 }}>
          <div className="kv"><span>Location</span><span>{entry.locationType === 'Listed' ? `GVP ${entry.gvpNo} – ${entry.locality}` : entry.placeName}</span></div>
          <div className="kv"><span>Week</span><span>{entry.surveyWeek}</span></div>
          <div className="kv"><span>Visited</span><span>{prettyDateTime(entry.visitDate, entry.visitTime)}</span></div>
          <div className="kv"><span>Photos</span><span>{entry.photos.length}</span></div>
          <div className="kv"><span>Entry ID</span><span style={{ fontFamily: 'ui-monospace,monospace', fontSize: 12 }}>{entry.entryId.slice(0, 13)}</span></div>
        </div>
        <button type="button" className="btn primary" onClick={onNext}>Start the next entry</button>
      </div>
    </div>
    </Portal>
  )
}
