import { useState } from 'react'
import SectionCard from './SectionCard.jsx'
import Field from './Field.jsx'
import YesNo from './YesNo.jsx'
import LocationPicker from './LocationPicker.jsx'
import { PinIcon, ChevronIcon, ExternalIcon, CrosshairIcon, AlertIcon } from './Icons.jsx'

const mapUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

/** Fields 4 to 7. */
export default function LocationSection({ form, set, errors, locations, progress, duplicateWarning }) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [gps, setGps] = useState({ busy: false, error: '', accuracy: null })

  const selected = form.gvpNo ? locations.find(l => l.no === form.gvpNo) : null

  function pickLocation(l) {
    set({
      gvpNo: l.no, locality: l.locality, ward: l.ward, zone: l.zone,
      lat: l.lat, lng: l.lng, locationCategory: l.type || ''
    })
  }

  function useMyLocation(target = 'current') {
    if (!navigator.geolocation) {
      setGps({ busy: false, error: 'This phone does not allow the page to read its location. Type the coordinates instead.', accuracy: null })
      return
    }
    setGps({ busy: true, error: '', accuracy: null })
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude.toFixed(6)
        const lng = pos.coords.longitude.toFixed(6)
        set(target === 'new' ? { newLat: lat, newLng: lng } : { lat, lng })
        setGps({ busy: false, error: '', accuracy: Math.round(pos.coords.accuracy) })
      },
      err => setGps({
        busy: false,
        accuracy: null,
        error: err.code === 1
          ? 'Location permission was refused. Allow it in the browser, or type the coordinates.'
          : 'The phone could not get a fix. Type the coordinates instead.'
      }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    )
  }

  return (
    <SectionCard step="3" title="Location" subtitle="Pick a point from the list, or add one that is not on it">
      <fieldset className="field" style={{ border: 0, padding: 0, margin: '0 0 18px', minWidth: 0 }}>
        <legend className="label" style={{ padding: 0 }}>
          Location type<span className="req" aria-hidden="true">*</span>
        </legend>
        <div className={`seg${errors.locationType ? ' invalid' : ''}`}>
          {[['Listed', 'From the list'], ['Additional', 'Additional location']].map(([v, label]) => (
            <label key={v}>
              <input
                type="radio"
                name="locationType"
                value={v}
                checked={form.locationType === v}
                onChange={() => set({ locationType: v })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {form.locationType === 'Listed' && (
        <>
          <Field label="Location" required error={errors.gvpNo}>
            <button type="button" className={`picker-btn${selected ? ' filled' : ''}`} onClick={() => setPickerOpen(true)}>
              <PinIcon size={20} style={{ color: 'var(--green-600)', flex: 'none' }} />
              <span className="txt">
                {selected
                  ? <>
                      <span className="t1">GVP {selected.no} – {selected.locality}, {selected.ward} ward</span>
                      <span className="t2">{selected.zone} · {selected.lat.toFixed(6)}, {selected.lng.toFixed(6)}{selected.type ? ` · ${selected.type}` : ''}</span>
                    </>
                  : <>
                      <span className="t1" style={{ color: 'var(--muted)', fontWeight: 500 }}>Search the {locations.length} listed points</span>
                      <span className="t2">By GVP number, locality, ward or zone</span>
                    </>}
              </span>
              <ChevronIcon size={18} style={{ color: 'var(--muted)', flex: 'none' }} />
            </button>
            {selected && (
              <a className="linkbtn" href={mapUrl(selected.lat, selected.lng)} target="_blank" rel="noreferrer"
                 style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginTop: 8 }}>
                <ExternalIcon size={15} /> Open in map
              </a>
            )}
          </Field>

          {duplicateWarning && (
            <div className="banner warn">
              <AlertIcon size={18} style={{ flex: 'none', marginTop: 1 }} />
              <span><b>Already surveyed in {form.surveyWeek}</b>{duplicateWarning}</span>
            </div>
          )}

          <YesNo
            name="pointShifted"
            label="Has the point shifted nearby?"
            value={form.pointShifted}
            onChange={v => set({ pointShifted: v })}
            error={errors.pointShifted}
          />

          {form.pointShifted === 'Yes' && (
            <Field
              label="New coordinates"
              required
              error={errors.newLat || errors.newLng}
              hint={gps.accuracy ? `Fix taken, accurate to about ${gps.accuracy} m.` : 'Take a fix here, or type the coordinates.'}
            >
              <div className="grid2">
                <input type="text" inputMode="decimal" aria-label="New latitude" placeholder="28.682057"
                  className={errors.newLat ? 'invalid' : ''} value={form.newLat}
                  onChange={e => set({ newLat: e.target.value })} />
                <input type="text" inputMode="decimal" aria-label="New longitude" placeholder="77.041375"
                  className={errors.newLng ? 'invalid' : ''} value={form.newLng}
                  onChange={e => set({ newLng: e.target.value })} />
              </div>
              <button type="button" className="btn ghost" style={{ marginTop: 10 }} disabled={gps.busy}
                onClick={() => useMyLocation('new')}>
                {gps.busy ? <><span className="spinner" style={{ borderTopColor: 'var(--green-700)', borderColor: 'rgba(15,76,58,.25)' }} />Finding you…</> : <><CrosshairIcon size={17} />Use my current location</>}
              </button>
              {gps.error && <p className="err"><AlertIcon size={15} />{gps.error}</p>}
            </Field>
          )}
        </>
      )}

      {form.locationType === 'Additional' && (
        <>
          <Field label="Place or landmark" required error={errors.placeName}>
            <input type="text" className={errors.placeName ? 'invalid' : ''}
              placeholder="e.g. End of the lane, near the park"
              value={form.placeName} onChange={e => set({ placeName: e.target.value })} />
          </Field>

          <Field
            label="Coordinates"
            required
            error={errors.lat || errors.lng}
            hint={gps.accuracy ? `Fix taken, accurate to about ${gps.accuracy} m.` : 'Take a fix here, or type them in if the GPS does not work.'}
          >
            <div className="grid2">
              <input type="text" inputMode="decimal" aria-label="Latitude" placeholder="28.682057"
                className={errors.lat ? 'invalid' : ''} value={form.lat}
                onChange={e => set({ lat: e.target.value })} />
              <input type="text" inputMode="decimal" aria-label="Longitude" placeholder="77.041375"
                className={errors.lng ? 'invalid' : ''} value={form.lng}
                onChange={e => set({ lng: e.target.value })} />
            </div>
            <button type="button" className="btn ghost" style={{ marginTop: 10 }} disabled={gps.busy}
              onClick={() => useMyLocation('current')}>
              {gps.busy ? <><span className="spinner" style={{ borderTopColor: 'var(--green-700)', borderColor: 'rgba(15,76,58,.25)' }} />Finding you…</> : <><CrosshairIcon size={17} />Use my current location</>}
            </button>
            {gps.error && <p className="err"><AlertIcon size={15} />{gps.error}</p>}
            {form.lat && form.lng && !errors.lat && !errors.lng && (
              <a className="linkbtn" href={mapUrl(form.lat, form.lng)} target="_blank" rel="noreferrer"
                 style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginTop: 8 }}>
                <ExternalIcon size={15} /> Open in map
              </a>
            )}
          </Field>
        </>
      )}

      <LocationPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        locations={locations}
        progress={progress}
        week={form.surveyWeek}
        selectedNo={form.gvpNo}
        onPick={pickLocation}
      />
    </SectionCard>
  )
}
