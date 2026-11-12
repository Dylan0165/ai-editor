import { useEffect, useRef } from 'react'
import type { AppModel } from '../lib/app-types'
import type { Article } from '../lib/types'
import { SAMPLES, EMPTY_ARTICLE } from '../lib/samples'
import { splitPastedArticle, wordCount } from '../lib/text'
import { formatMs } from '../lib/format'
import { Button, EmptyState, Icon, Kicker, Meter } from '../components/ui'

const STAGES = ['Blokken ophalen', 'Kern eruit halen', 'Vier vormen maken', 'Namen en bedragen tellen']

function stageIndex(stage: string): number {
  return STAGES.indexOf(stage)
}

export function Werkbank({ app }: { app: AppModel }) {
  const source = app.source

  function onPaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData('text')
    if (!text || source.body.trim()) return
    if (text.trim().length < 60) return
    event.preventDefault()
    const parsed = splitPastedArticle(text)
    app.loadArticle({
      ...source,
      title: parsed.title || source.title,
      body: parsed.body,
      source: 'plak',
      sourceName: 'geplakt',
      publishedAt: null,
    })
  }

  function onSampleChange(value: string) {
    if (!value) return
    if (value === 'leeg') {
      app.loadArticle({ ...EMPTY_ARTICLE })
      return
    }
    const sample = SAMPLES.find((item) => item.id === value)
    if (sample) app.loadArticle({ ...sample.article })
  }

  return (
    <div className="workbench">
      <section className="source-panel">
        <div className="panel-head">
          <div className="head-left">
            <Kicker>Bron</Kicker>
            <span className="head-meta mono">
              {source.sourceName}
              {source.publishedAt ? ` · ${source.publishedAt}` : ''}
              {` · ${wordCount(source.body)} woorden`}
            </span>
          </div>
          <label className="sample-select">
            <select value="" onChange={(event) => onSampleChange(event.target.value)} aria-label="Voorbeeld laden">
              <option value="">Voorbeeld…</option>
              {SAMPLES.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.label}
                </option>
              ))}
              <option value="leeg">Leeg veld</option>
            </select>
            <Icon name="chevron" size={13} />
          </label>
        </div>

        <div className="source-body">
          <textarea
            className="title-input"
            rows={1}
            value={source.title}
            placeholder="Titel van het artikel"
            spellCheck={false}
            onChange={(event) =>
              app.setSource({
                ...source,
                title: event.target.value,
                source: source.source === 'voorbeeld' ? 'voorbeeld' : 'plak',
              })
            }
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault()
            }}
          />
          <textarea
            className="body-input"
            value={source.body}
            placeholder="Plak hier het artikel. AI Editor haalt zelf de titel eruit als die erboven staat."
            onChange={(event) =>
              app.setSource({
                ...source,
                body: event.target.value,
                source: 'plak',
                sourceName: source.sourceName === 'geplakt' ? 'geplakt' : source.sourceName,
              })
            }
            onPaste={onPaste}
            spellCheck={false}
          />
        </div>

        <div className="source-foot">
          <div className="blocks-row">
            <Kicker>Blokken</Kicker>
            <div className="chips">
              <BlockChips app={app} />
            </div>
          </div>
          <button className="cta" onClick={app.generate} disabled={!app.hasArticle || app.busy}>
            <span>
              {app.busy ? 'Bezig met maken…' : app.outputs ? 'Opnieuw maken' : 'Maak vier vormen'}
            </span>
            <kbd>{typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent) ? 'Ctrl' : '⌘'} Enter</kbd>
          </button>
          <p className="hint">
            {app.settings.provider === 'local'
              ? 'Lokaal · geen model nodig · niets verlaat deze computer'
              : `Model · ${app.settings.model} · ${app.settings.hasApiKey ? 'sleutel ingesteld' : 'sleutel ontbreekt'}`}
          </p>
        </div>
      </section>

      <section className="output-panel">
        <div className="panel-head">
          <div className="head-left">
            <Kicker>Uitvoer</Kicker>
            <span className="badge">3 niveaus</span>
          </div>
          <div className="head-right">
            {app.meta ? (
              <span className="head-meta mono">
                {app.meta.model} · {formatMs(app.meta.ms)}
              </span>
            ) : (
              <span className="head-meta mono">nog niets gemaakt</span>
            )}
          </div>
        </div>

        {app.error ? (
          <div className="error-banner">
            <Icon name="alert" size={16} />
            <div>
              <strong>Dat ging niet goed</strong>
              <p>{app.error}</p>
            </div>
          </div>
        ) : null}

        {app.busy && !app.outputs ? (
          <Generating stage={app.stage} />
        ) : !app.outputs ? (
          <EmptyState hasArticle={app.hasArticle} onGenerate={app.generate} />
        ) : (
          <div className="output-scroll">
            <PushCard app={app} />
            <BulletsCard app={app} />
            <DeepCard app={app} />
            <div className="provenance-line">
              <Icon name="check" size={12} />
              herkomst vastgelegd · bron + model + tijd
            </div>
          </div>
        )}

        {app.outputs ? (
          <footer className="output-foot">
            <div className="checks">
              {app.checks.map((check) => (
                <span key={check.id} className={`check check-${check.status}`} title={check.detail}>
                  <span className="check-dot" />
                  {check.label}
                </span>
              ))}
            </div>
            <div className="foot-actions">
              <Button
                variant={app.approved ? 'success' : 'primary'}
                onClick={app.approve}
                disabled={app.busy || (!app.approved && app.checks.some((check) => check.status === 'fail'))}
                title={app.checks.some((check) => check.status === 'fail') ? 'Los eerst de rode controle op' : ''}
              >
                <Icon name="check" size={14} />
                {app.approved ? 'Klaar voor redactie' : 'Klaar voor redactie'}
              </Button>
              <Button variant="ghost" onClick={() => app.setView('audio')}>
                <Icon name="volume" size={14} />
                Audio maken
              </Button>
              <Button variant="ghost" onClick={() => app.setView('vertalen')}>
                Vertaal naar EN
                <Icon name="arrow" size={14} />
              </Button>
            </div>
          </footer>
        ) : null}
      </section>
    </div>
  )
}

function BlockChips({ app }: { app: AppModel }) {
  const items: Array<[string, string]> = [
    ['wie', app.blocks.wie.join(' · ')],
    ['wat', app.blocks.wat === app.source.title ? '' : app.blocks.wat],
    ['waar', app.blocks.waar.join(' · ')],
    ['geld', app.blocks.geld.join(' · ')],
    ['citaat', app.blocks.citaat],
    ['tijdvak', app.blocks.tijdvak.join(' · ')],
    ['vervolg', app.blocks.vervolg],
  ]
  const filled = items.filter(([, value]) => value)
  if (!filled.length) return <span className="chips-empty">Nog geen blokken — plak een artikel.</span>
  return (
    <>
      {filled.map(([label, value]) => (
        <span key={label} className="chip" title={`${label}: ${value}`}>
          <em>{label}</em>
          <span>{value}</span>
        </span>
      ))}
    </>
  )
}

function Generating({ stage }: { stage: string }) {
  const active = Math.max(0, stageIndex(stage))
  return (
    <div className="generating">
      <Kicker>Bezig</Kicker>
      <h2>{stage || 'Even rekenen'}</h2>
      <ol className="stage-list">
        {STAGES.map((item, index) => (
          <li key={item} className={index < active ? 'is-done' : index === active ? 'is-active' : ''}>
            <span className="stage-num">{String(index + 1).padStart(2, '0')}</span>
            <span>{item}</span>
            {index === active ? <span className="stage-pulse" /> : null}
          </li>
        ))}
      </ol>
      <div className="skeletons">
        <div className="skeleton skeleton-a" />
        <div className="skeleton skeleton-b" />
        <div className="skeleton skeleton-c" />
      </div>
    </div>
  )
}

function PushCard({ app }: { app: AppModel }) {
  const push = app.outputs?.push ?? ''
  const length = push.length
  return (
    <article className="out-card">
      <header className="card-head">
        <div className="card-label">
          <Kicker>Pushmelding</Kicker>
          <span className="card-note">1–2 zinnen</span>
        </div>
        <span className={`count mono ${length > 200 ? 'is-over' : ''}`}>{length} / 200</span>
      </header>
      <Meter value={length} max={200} />
      <textarea
        className="card-text push-text"
        value={push}
        spellCheck={false}
        onChange={(event) => app.updateOutputs({ push: event.target.value })}
      />
      <footer className="card-foot">
        <span className="micro">Voor de app, de nieuwsbrief en de sociale kanalen</span>
        <button className="text-btn" onClick={() => app.copy(push, 'Pushmelding gekopieerd')}>
          <Icon name="copy" size={13} />
          Kopieer
        </button>
      </footer>
    </article>
  )
}

function BulletsCard({ app }: { app: AppModel }) {
  const bullets = app.outputs?.bullets ?? []
  function update(index: number, value: string) {
    const next = [...bullets]
    next[index] = value
    app.updateOutputs({ bullets: next })
  }
  return (
    <article className="out-card">
      <header className="card-head">
        <div className="card-label">
          <Kicker>Vijf bullets</Kicker>
          <span className="card-note">de kern in vijf zinnen</span>
        </div>
        <span className="count mono">{bullets.filter((bullet) => bullet.trim()).length} / 5</span>
      </header>
      <div className="bullets">
        {bullets.map((bullet, index) => (
          <label className="bullet-row" key={index}>
            <span className="bullet-mark" aria-hidden />
            <textarea
              className="bullet-text"
              rows={1}
              value={bullet}
              spellCheck={false}
              onChange={(event) => update(index, event.target.value)}
            />
          </label>
        ))}
      </div>
      <footer className="card-foot">
        <span className="micro">Komt in het blok “In het kort” op de site</span>
        <button className="text-btn" onClick={() => app.copy(bullets.map((b) => `• ${b}`).join('\n'), 'Bullets gekopieerd')}>
          <Icon name="copy" size={13} />
          Kopieer
        </button>
      </footer>
    </article>
  )
}

function DeepCard({ app }: { app: AppModel }) {
  const diep = app.outputs?.diep ?? ''
  return (
    <article className="out-card">
      <header className="card-head">
        <div className="card-label">
          <Kicker>Diep</Kicker>
          <span className="card-note">de lange tekst</span>
        </div>
        <span className="count mono">{wordCount(diep)} woorden</span>
      </header>
      <textarea
        className="card-text deep-text"
        value={diep}
        spellCheck={false}
        onChange={(event) => app.updateOutputs({ diep: event.target.value })}
      />
      <footer className="card-foot">
        <span className="micro">Basis voor het artikel op de site</span>
        <button className="text-btn" onClick={() => app.copy(diep, 'Lange tekst gekopieerd')}>
          <Icon name="copy" size={13} />
          Kopieer
        </button>
      </footer>
    </article>
  )
}
