import { AlertIcon } from './Icons.jsx'

/** Label + hint + error wrapper shared by every input in the form. */
export default function Field({ label, required, optional, hint, error, htmlFor, children }) {
  return (
    <div className="field">
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="req" aria-hidden="true">*</span>}
          {optional && <span className="opt">optional</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p className="err" role="alert"><AlertIcon size={15} />{error}</p>}
    </div>
  )
}
