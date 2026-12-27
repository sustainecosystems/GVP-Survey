import { AlertIcon } from './Icons.jsx'

/**
 * Large Yes / No buttons, nothing selected in advance.
 * Pass options={['Yes','No','Cannot tell']} for the CCTV-working question.
 */
export default function YesNo({ name, label, value, onChange, error, options = ['Yes', 'No'], hint }) {
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: '0 0 18px', minWidth: 0 }}>
      <legend className="label" style={{ padding: 0 }}>
        {label}<span className="req" aria-hidden="true">*</span>
      </legend>
      <div className={`seg yn${options.length > 2 ? ' wrap' : ''}${error ? ' invalid' : ''}`}>
        {options.map(opt => (
          <label key={opt}>
            <input
              type="radio"
              name={name}
              value={opt}
              checked={value === opt}
              onChange={() => onChange(opt)}
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p className="err" role="alert"><AlertIcon size={15} />{error}</p>}
    </fieldset>
  )
}
