import SectionCard from './SectionCard.jsx'
import Field from './Field.jsx'

/** Field 14. */
export default function ObservationsSection({ value, onChange }) {
  return (
    <SectionCard step="5" title="Observations" subtitle="Anything worth noting for the CAQM follow-up">
      <Field label="Observations" optional htmlFor="observations"
        hint={`${value.length} characters`}>
        <textarea
          id="observations"
          placeholder="What you saw, who you spoke to, anything unusual…"
          maxLength={2000}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      </Field>
    </SectionCard>
  )
}
