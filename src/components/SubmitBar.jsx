import { AlertIcon } from './Icons.jsx'

export default function SubmitBar({ busy, onSubmit, errorCount, status }) {
  return (
    <div className="submitbar">
      <div className="inner">
        {errorCount > 0 && (
          <div className="banner err" style={{ marginBottom: 10, background: '#fff' }}>
            <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
            <span>{errorCount === 1 ? '1 answer is still missing' : `${errorCount} answers are still missing`} — they are marked in red above.</span>
          </div>
        )}
        <button type="button" className="btn primary" onClick={onSubmit} disabled={busy}>
          {busy ? <><span className="spinner" />{status || 'Saving…'}</> : 'Submit entry'}
        </button>
      </div>
    </div>
  )
}
