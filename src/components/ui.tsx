import { useEffect, useRef, type ReactNode } from 'react'

export function Icon({
  name,
  size = 16,
  className = '',
}: {
  name: 'settings' | 'archive' | 'copy' | 'check' | 'play' | 'pause' | 'arrow' | 'close' | 'refresh' | 'volume' | 'link' | 'alert' | 'chevron' | 'trash' | 'external'
  size?: number
  className?: string
}) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
  }
  const paths: Record<string, ReactNode> = {
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
      </>
    ),
    archive: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7" />
        <path d="M3 4v5h5" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    copy: (
      <>
        <rect x="9" y="9" width="12" height="12" rx="2" />
        <path d="M5 15V5a2 2 0 0 1 2-2h10" />
      </>
    ),
    check: <path d="m4 12 5 5L20 6" />,
    play: <path d="M8 5v14l11-7Z" />,
    pause: (
      <>
        <rect x="7" y="5" width="3.5" height="14" rx="1" />
        <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12" />
        <path d="m18 6-12 12" />
      </>
    ),
    refresh: (
      <>
        <path d="M21 12a9 9 0 1 1-2.6-6.4" />
        <path d="M21 3v6h-6" />
      </>
    ),
    volume: (
      <>
        <path d="M11 5 6 9H2v6h4l5 4Z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </>
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5" />
        <path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5" />
      </>
    ),
    alert: (
      <>
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    trash: (
      <>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      </>
    ),
    external: (
      <>
        <path d="M15 3h6v6" />
        <path d="M10 14 21 3" />
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      </>
    ),
  }
  return <svg {...common}>{paths[name]}</svg>
}

export function Button({
  children,
  variant = 'ghost',
  size = 'md',
  onClick,
  disabled,
  title,
  className = '',
  type = 'button',
}: {
  children: ReactNode
  variant?: 'primary' | 'ghost' | 'quiet' | 'danger' | 'success'
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
  disabled?: boolean
  title?: string
  className?: string
  type?: 'button' | 'submit'
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size} ${className}`}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {children}
    </button>
  )
}

export function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`kicker ${className}`}>{children}</span>
}

export function Meter({ value, max }: { value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <span className={`meter ${pct > 100 ? 'over' : ''}`} aria-hidden>
      <span className="meter-fill" style={{ width: `${pct}%` }} />
    </span>
  )
}

export function useAutoSize(value: string, max = 560) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(node.scrollHeight + 2, max)}px`
  }, [value, max])
  return ref
}

export function Modal({
  open,
  onClose,
  title,
  kicker,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  kicker: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className={`sheet ${wide ? 'sheet-wide' : ''}`} onMouseDown={(event) => event.stopPropagation()}>
        <header className="sheet-head">
          <div>
            <Kicker>{kicker}</Kicker>
            <h2>{title}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Sluiten">
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div className={`toast ${message ? 'is-visible' : ''}`} role="status">
      <Icon name="check" size={14} />
      <span>{message}</span>
    </div>
  )
}

export function ProgressBar({ label, progress }: { label: string; progress: number }) {
  const value = Math.max(0, Math.min(100, progress))
  return (
    <div
      className="job-strip"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      aria-label={label}
    >
      <span className="job-fill" style={{ width: `${value}%` }} />
      <span className="job-text">
        <span className="job-dot" />
        {label}
        <em>{Math.round(value)}%</em>
      </span>
    </div>
  )
}

export function EmptyState({ hasArticle, onGenerate }: { hasArticle: boolean; onGenerate: () => void }) {
  return (
    <div className="empty">
      <Kicker>Wat je krijgt</Kicker>
      <h2>
        Eén verhaal,
        <br />
        vier vormen.
      </h2>
      <p>
        Plak links een artikel. AI Editor haalt de kern eruit en maakt een pushmelding, vijf punten, een lange
        tekst, een Engelse versie en een radioscript.
      </p>
      <ol className="steps">
        <li>
          <span className="step-num">01</span>
          <span>
            <strong>Blokken</strong>
            <em>wie, wat, waar, geld, citaat</em>
          </span>
        </li>
        <li>
          <span className="step-num">02</span>
          <span>
            <strong>Drie lengtes</strong>
            <em>push, bullets, lange tekst</em>
          </span>
        </li>
        <li>
          <span className="step-num">03</span>
          <span>
            <strong>EN en audio</strong>
            <em>voor internationals en de studio</em>
          </span>
        </li>
      </ol>
      <button className="empty-action" onClick={onGenerate} disabled={!hasArticle}>
        {hasArticle ? 'Maak vier vormen' : 'Plak eerst een artikel'}
        <Icon name="arrow" size={14} />
      </button>
    </div>
  )
}
