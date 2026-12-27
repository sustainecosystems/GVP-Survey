import SectionCard from './SectionCard.jsx'
import YesNo from './YesNo.jsx'
import { showVisibleChange } from '../lib/validation.js'

/** Fields 8 to 13. Nothing is selected in advance. */
export default function FindingsSection({ form, set, errors }) {
  return (
    <SectionCard step="4" title="What you see" subtitle="Answer for this point, as it is right now">
      <YesNo name="wasteAccumulation" label="Is there waste accumulation (garbage vulnerable point)?"
        value={form.wasteAccumulation} onChange={v => set({ wasteAccumulation: v })} error={errors.wasteAccumulation} />

      <YesNo name="wasteBurning" label="Is waste burning happening?"
        value={form.wasteBurning} onChange={v => set({ wasteBurning: v })} error={errors.wasteBurning} />

      <YesNo name="cctvInstalled" label="Is a public CCTV installed?"
        value={form.cctvInstalled} onChange={v => set({ cctvInstalled: v, cctvWorking: v === 'Yes' ? form.cctvWorking : '' })}
        error={errors.cctvInstalled} />

      {form.cctvInstalled === 'Yes' && (
        <YesNo name="cctvWorking" label="Is the CCTV working?" options={['Yes', 'No', 'Cannot tell']}
          value={form.cctvWorking} onChange={v => set({ cctvWorking: v })} error={errors.cctvWorking} />
      )}

      {showVisibleChange(form) && (
        <YesNo name="visibleChange" label="Any visible change since the last visit?"
          value={form.visibleChange} onChange={v => set({ visibleChange: v })} error={errors.visibleChange}
          hint="Compared with the Week 1 visit to this point." />
      )}

      <YesNo name="correctiveAction" label="Has any clean-up or other corrective action been taken?"
        value={form.correctiveAction} onChange={v => set({ correctiveAction: v })} error={errors.correctiveAction} />
    </SectionCard>
  )
}
