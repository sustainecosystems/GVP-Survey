import { AlertIcon } from './Icons.jsx'
import Portal from './Portal.jsx'

/** Used for the "this location already has an entry this week" check. */
export default function ConfirmDialog({ open, title, body, confirmLabel, onConfirm, onCancel }) {
  if (!open) return null
  return (
    <Portal>
      <div className="sheet-backdrop" onClick={onCancel} />
      <div className="done-wrap" style={{ background: 'transparent', zIndex: 65 }}>
        <div className="done-card" role="alertdialog" aria-modal="true" aria-label={title}>
          <div className="tick" style={{ background: 'var(--amber-bg)' }}>
            <AlertIcon size={34} style={{ color: 'var(--gold-dark)' }} />
          </div>
          <h2>{title}</h2>
          <p>{body}</p>
          <button type="button" className="btn primary" onClick={onConfirm}>{confirmLabel}</button>
          <button type="button" className="btn ghost" style={{ marginTop: 10 }} onClick={onCancel}>Go back and check</button>
        </div>
      </div>
    </Portal>
  )
}
