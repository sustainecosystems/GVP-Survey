import SectionCard from './SectionCard.jsx'
import Field from './Field.jsx'

/** Field 1. Typed again for every entry, so two people can share a phone. */
export default function SurveyorSection({ value, onChange, error }) {
  return (
    <SectionCard step="1" title="Surveyor" subtitle="Who filled in this entry">
      <Field label="Surveyor name" required error={error} htmlFor="surveyorName">
        <input
          id="surveyorName"
          type="text"
          autoComplete="name"
          className={error ? 'invalid' : ''}
          placeholder="Your full name"
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      </Field>
    </SectionCard>
  )
}
