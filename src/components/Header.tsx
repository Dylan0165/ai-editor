import type { View } from '../lib/types'
import type { AppModel } from '../lib/app-types'
import { Icon, Kicker } from './ui'

const TABS: Array<{ id: View; label: string }> = [
  { id: 'werkbank', label: 'Samenvatten' },
  { id: 'vertalen', label: 'Vertalen' },
  { id: 'audio', label: 'Audio' },
  { id: 'publicatie', label: 'Publicatie' },
  { id: 'wiki', label: 'Wiki' },
]

export function Header({ app }: { app: AppModel }) {
  const providerLabel =
    app.settings.provider === 'local' ? 'lokaal' : app.settings.model.replace(/^deepseek-/, 'deepseek·')

  return (
    <header className="app-header">
      <div className="brand">
        <span className="mark" aria-hidden>
          <img src="/logo-mark.png" alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />
          <span className="mark-fallback">AI</span>
        </span>
        <span className="brand-text">
          <span className="brand-name">AI Editor</span>
          <span className="brand-sub">redactietool · Studio040</span>
        </span>
      </div>

      <nav className="tabs" aria-label="Onderdelen">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={`tab ${app.view === tab.id ? 'is-active' : ''}`}
            onClick={() => app.setView(tab.id)}
          >
            {tab.label}
            {tab.id === 'publicatie' && app.publishedAt ? <span className="tab-dot" /> : null}
          </button>
        ))}
      </nav>

      <div className="header-right">
        <span className={`provider-pill ${app.settings.provider === 'local' ? 'is-local' : 'is-live'}`}>
          <span className="dot" />
          {providerLabel}
        </span>
        <button className="icon-btn" onClick={app.openArchive} title="Archief" aria-label="Archief">
          <Icon name="archive" size={17} />
        </button>
        <button className="icon-btn" onClick={app.openSettings} title="Instellingen" aria-label="Instellingen">
          <Icon name="settings" size={17} />
        </button>
      </div>

      {app.busy ? (
        <div className="header-progress" aria-hidden>
          <span />
        </div>
      ) : null}
    </header>
  )
}

export function ViewIntro({
  kicker,
  title,
  children,
}: {
  kicker: string
  title: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="view-intro">
      <Kicker>{kicker}</Kicker>
      <h1>{title}</h1>
      {children ? <p>{children}</p> : null}
    </div>
  )
}
