import logo from '../public/images/logo.png'
import chintanLogo from '../public/images/Chintan-logo.png'
import { useState, useRef } from 'react'
import { verifyPin } from '../lib/api.js'
import { LockIcon, AlertIcon } from './Icons.jsx'
import LoadingOverlay from './LoadingOverlay.jsx'

/**
 * Shared team PIN. The PIN itself lives in the Apps Script project on
 * the account and is checked there — it is not in this page's code,
 * and it is never shown or hinted at on screen.
 */
export default function PinGate({ onUnlock }) {
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const inputRef = useRef(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (busy || pin.length !== 4) return
    setBusy(true); setError('')
    try {
      const data = await verifyPin(pin)
      onUnlock(data)
    } catch (err) {
      setError(err.message || 'That PIN was not accepted.')
      setPin('')
      setShake(true)
      setTimeout(() => setShake(false), 400)
      inputRef.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <LoadingOverlay open={busy} title="Checking the PIN…" subtitle="One moment." />
    <div className="gate">
      <form className={`box${shake ? ' shake' : ''}`} onSubmit={handleSubmit}>
        <div className="marks">
          <img className="mark mark-chintan" src={chintanLogo} alt="Chintan" />
          <span className="mark-sep" aria-hidden="true" />
          <img className="mark" src={logo} alt="SustainEco Systems and Services" />
        </div>
        <h1>GVP &amp; waste burning survey</h1>
        <p className="sub">SustainEco Systems and Services</p>

        <label className="label" htmlFor="pin">
          <LockIcon size={16} /> Team PIN<span className="req" aria-hidden="true">*</span>
        </label>
        <input
          ref={inputRef}
          id="pin"
          className={`pin-input${error ? ' invalid' : ''}`}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          maxLength={4}
          value={pin}
          placeholder="••••"
          onChange={e => { setPin(e.target.value.replace(/\D/g, '').slice(0, 4)); setError('') }}
          onKeyDown={e => { if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault() }}
          onPaste={e => {
            e.preventDefault()
            setPin((e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 4))
            setError('')
          }}
        />
        {error && <p className="err" role="alert"><AlertIcon size={15} />{error}</p>}

        <button className="btn primary" type="submit" disabled={busy || pin.length !== 4} style={{ marginTop: 18 }}>
          {busy ? <><span className="spinner" />Checking…</> : 'Open the survey'}
        </button>

        <p className="foot">Ask your team coordinator at SustainEco for the PIN.</p>
      </form>
    </div>
    </>
  )
}
