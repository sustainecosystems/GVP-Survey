import SectionCard from './SectionCard.jsx'
import Field from './Field.jsx'
import { prettyDateTime } from '../lib/datetime.js'

/** Fields 2 and 3: date and time of visit (Indian time), and the survey week. */
export default function VisitSection({ form, set, errors, autoFilled, onResetToNow }) {
  return (
    <SectionCard step="2" title="Visit" subtitle="Filled automatically in Indian time — tap to change">
      <Field
        label="Date and time of visit"
        required
        error={errors.visitDate || errors.visitTime}
        hint={autoFilled
          ? 'Updates to the moment you submit. Edit it and your value is kept.'
          : `Edited — this will be saved as ${prettyDateTime(form.visitDate, form.visitTime)}.`}
      >
        <div className="grid2">
          <input
            type="date"
            aria-label="Date of visit"
            className={errors.visitDate ? 'invalid' : ''}
            value={form.visitDate}
            onChange={e => set({ visitDate: e.target.value, dateTimeEdited: true })}
          />
          <input
            type="time"
            aria-label="Time of visit"
            className={errors.visitTime ? 'invalid' : ''}
            value={form.visitTime}
            onChange={e => set({ visitTime: e.target.value, dateTimeEdited: true })}
          />
        </div>
        {!autoFilled && (
          <button type="button" className="linkbtn" onClick={onResetToNow}>
            Use the current date and time instead
          </button>
        )}
      </Field>

      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <legend className="label" style={{ padding: 0 }}>
          Survey week<span className="req" aria-hidden="true">*</span>
        </legend>
        <div className={`seg${errors.surveyWeek ? ' invalid' : ''}`}>
          {['Week 1', 'Week 2'].map(w => (
            <label key={w}>
              <input
                type="radio"
                name="surveyWeek"
                value={w}
                checked={form.surveyWeek === w}
                onChange={() => set({ surveyWeek: w, weekEdited: true })}
              />
              <span>{w}</span>
            </label>
          ))}
        </div>
        <p className="hint">
          {form.weekEdited ? 'Changed by you.' : 'Worked out from the visit date and the survey start date.'}
        </p>
      </fieldset>
    </SectionCard>
  )
}
