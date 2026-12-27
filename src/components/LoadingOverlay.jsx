import Portal from './Portal.jsx'

/**
 * The one loader used everywhere something is being waited for: the PIN
 * check, saving an entry, reading the sheet. Always in the middle of the
 * screen, and it blocks the page so nothing is tapped twice.
 */
export default function LoadingOverlay({ open, title = 'Please wait…', subtitle, note }) {
  if (!open) return null
  return (
    <Portal>
      <div className="saving-wrap" role="alert" aria-live="assertive" aria-busy="true">
        <div className="saving-card">
          <div className="big-spinner" />
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
          {note && <p className="keep">{note}</p>}
        </div>
      </div>
    </Portal>
  )
}
