import { useRef, useState } from 'react'
import SectionCard from './SectionCard.jsx'
import { compressImage, prettyBytes } from '../lib/photos.js'
import { MAX_PHOTOS, MIN_PHOTOS } from '../lib/config.js'
import { CameraIcon, UploadIcon, AlertIcon } from './Icons.jsx'

/** Field 15: 1 to 5 photos, taken in the page or picked from the phone. */
export default function PhotosSection({ photos, onChange, error }) {
  const cameraRef = useRef(null)
  const uploadRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')

  async function handleFiles(e) {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    setBusy(true); setLocalError('')
    const room = MAX_PHOTOS - photos.length
    const added = []
    for (const file of files.slice(0, room)) {
      try { added.push(await compressImage(file)) }
      catch { setLocalError(`“${file.name}” could not be read as a photo.`) }
    }
    if (files.length > room) setLocalError(`Only ${MAX_PHOTOS} photos can go with one entry.`)
    onChange([...photos, ...added])
    setBusy(false)
  }

  const full = photos.length >= MAX_PHOTOS
  const shown = error || localError

  return (
    <SectionCard step="6" title="Photos" subtitle={`At least ${MIN_PHOTOS}, up to ${MAX_PHOTOS} · reduced before upload`}>
      <div className="grid2">
        <button type="button" className="btn ghost" disabled={full || busy} onClick={() => cameraRef.current.click()}>
          <CameraIcon size={18} /> Take photo
        </button>
        <button type="button" className="btn ghost" disabled={full || busy} onClick={() => uploadRef.current.click()}>
          <UploadIcon size={18} /> Upload photo
        </button>
      </div>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleFiles} />
      <input ref={uploadRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} />

      {busy && <p className="hint">Preparing photo…</p>}

      {photos.length > 0 && (
        <div className="photo-grid">
          {photos.map((p, i) => (
            <figure className="thumb" key={p.id} style={{ margin: 0 }}>
              <img src={p.dataUrl} alt={`Photo ${i + 1}`} />
              <button type="button" className="rm" aria-label={`Remove photo ${i + 1}`}
                onClick={() => onChange(photos.filter(x => x.id !== p.id))}>×</button>
              <figcaption className="sz">{prettyBytes(p.bytes)}</figcaption>
            </figure>
          ))}
        </div>
      )}

      <p className="hint">
        {photos.length}/{MAX_PHOTOS} added{full ? ' — that is the maximum.' : '.'} Saved to the Drive folder
        and linked from the sheet.
      </p>
      {shown && <p className="err" role="alert"><AlertIcon size={15} />{shown}</p>}
    </SectionCard>
  )
}
