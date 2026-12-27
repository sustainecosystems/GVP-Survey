import logo from '../public/images/logo.png'
import { ClipboardIcon, ChartIcon, CloudOffIcon, LockIcon, ListIcon } from './Icons.jsx'

export default function AppHeader({ tab, onTab, online, pending, onLock }) {
  return (
    <header className="appbar">
      <div className="inner">
        <div className="brand">
          <img className="logo" src={logo} alt="SustainEco Systems and Services" />
          <div style={{ minWidth: 0 }}>
            <h1>GVP survey</h1>
            <p>SustainEco · Delhi waste burning</p>
          </div>
        </div>
        <div className="spacer" />
        {pending > 0 && (
          <span className="chip ok" title="Entries waiting to be sent">
            <CloudOffIcon size={14} />{pending} waiting
          </span>
        )}
        <span className="chip" title={online ? 'Connected' : 'No connection'}>
          <i className={`dot${online ? '' : ' off'}`} />{online ? 'Online' : 'Offline'}
        </span>
        <button type="button" className="iconbtn" onClick={onLock} title="Lock — ask for the PIN again" aria-label="Lock the survey">
          <LockIcon size={18} />
        </button>
      </div>
      <nav className="tabs" role="tablist" aria-label="Sections">
        <button role="tab" aria-selected={tab === 'form'} onClick={() => onTab('form')}>
          <ClipboardIcon size={16} /> New entry
        </button>
        <button role="tab" aria-selected={tab === 'entries'} onClick={() => onTab('entries')}>
          <ListIcon size={16} /> Entries
        </button>
        <button role="tab" aria-selected={tab === 'progress'} onClick={() => onTab('progress')}>
          <ChartIcon size={16} /> Progress
        </button>
      </nav>
    </header>
  )
}
