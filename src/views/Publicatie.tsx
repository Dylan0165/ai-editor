import { useState } from 'react'
import type { AppModel } from '../lib/app-types'
import { paragraphsOf, wordCount } from '../lib/text'
import { formatClock, formatLongDate } from '../lib/format'
import { Button, Icon, Kicker } from '../components/ui'
import { Rich } from '../components/Rich'
import { NoOutputs } from '../components/NoOutputs'

const SECTIONS = ['Politiek', 'Nieuws', 'Cultuur', 'Sport', 'Economie']

function guessSection(text: string): string {
  if (/gemeente|wethouder|raad|coalitie|oppositie|politiek|college/i.test(text)) return 'Politiek'
  if (/veiling|film|muziek|gitaar|concert|kunst|zanger|tentoonstelling/i.test(text)) return 'Cultuur'
  if (/voetbal|wedstrijd|club|trainer|speler|competitie/i.test(text)) return 'Sport'
  return 'Nieuws'
}

function englishSection(section: string): string {
  if (section === 'Politiek') return 'Politics'
  if (section === 'Cultuur') return 'Culture'
  if (section === 'Economie') return 'Economy'
  return section
}

export function Publicatie({ app }: { app: AppModel }) {
  const [language, setLanguage] = useState<'nl' | 'en'>('nl')
  const [showOrigin, setShowOrigin] = useState(true)
  const [section, setSection] = useState<string | null>(null)

  if (!app.outputs) {
    return (
      <NoOutputs
        app={app}
        kicker="Publicatie"
        title="Zo staat het er straks"
        text="Maak eerst de vier vormen. Daarna zie je hier de pagina zoals hij op de testsite komt te staan — met label en herkomst."
      />
    )
  }

  const outputs = app.outputs
  const meta = app.meta
  const activeSection = section ?? guessSection(`${app.source.title} ${app.source.body}`)
  const isEnglish = language === 'en'

  const nlParagraphs = paragraphsOf(outputs.diep)
  const lead = isEnglish ? outputs.en.lead : (nlParagraphs[0] ?? outputs.push)
  const body = isEnglish ? paragraphsOf(outputs.en.body) : nlParagraphs.slice(1)
  const bullets = isEnglish ? outputs.en.bullets : outputs.bullets
  const title = isEnglish ? outputs.en.title : outputs.title || app.source.title
  const sectionLabel = isEnglish ? englishSection(activeSection) : activeSection
  const generatedAt = meta?.at ?? new Date().toISOString()
  const readingMinutes = Math.max(
    1,
    Math.round((wordCount([title, lead, ...body, ...bullets].join(' ')) || 120) / 180),
  )
  const okChecks = app.checks.filter((check) => check.status === 'ok').length

  return (
    <div className="publish-view">
      <div className="publish-bar">
        <div className="publish-left">
          <Kicker>Publicatie</Kicker>
          <span className={`publish-state ${app.publishedAt ? 'is-live' : ''}`}>
            {app.publishedAt ? `gepubliceerd · ${formatClock(app.publishedAt)}` : 'concept · testsite'}
          </span>
        </div>

        <div className="publish-right">
          <label className="section-select">
            <select value={activeSection} onChange={(event) => setSection(event.target.value)} aria-label="Rubriek">
              {SECTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={12} />
          </label>

          <div className="segmented" role="group" aria-label="Taal">
            <button className={!isEnglish ? 'is-active' : ''} onClick={() => setLanguage('nl')}>
              NL
            </button>
            <button className={isEnglish ? 'is-active' : ''} onClick={() => setLanguage('en')}>
              EN
            </button>
          </div>

          <label className="switch">
            <input type="checkbox" checked={showOrigin} onChange={(event) => setShowOrigin(event.target.checked)} />
            <span className="switch-track" aria-hidden>
              <span />
            </span>
            Herkomst
          </label>

          <Button variant="ghost" onClick={app.openSite} title="Open de testsite in de browser">
            <Icon name="external" size={13} />
            Testsite
          </Button>

          <Button
            variant="primary"
            onClick={app.publish}
            disabled={!app.approved || Boolean(app.published) || app.publishing}
            title={!app.approved ? 'Zet eerst “Klaar voor redactie” in de werkbank' : ''}
          >
            {app.publishing ? (
              <>
                <span className="spinner dark" />
                Bezig…
              </>
            ) : app.published ? (
              <>
                <Icon name="check" size={14} />
                Gepubliceerd
              </>
            ) : (
              'Publiceer op testsite'
            )}
          </Button>
        </div>
      </div>

      {app.published ? (
        <div className="publish-status">
          <span className="publish-status-main">
            <Icon name="check" size={13} />
            Artikel staat op de testsite
          </span>
          <span className={`publish-reel reel-${app.reelStatus}`}>
            {app.reelStatus === 'working' || app.reelStatus === 'pending'
              ? 'Reel wordt gemaakt…'
              : app.reelStatus === 'ready'
                ? 'Reel staat erbij'
                : app.reelStatus === 'failed'
                  ? 'Reel mislukt'
                  : ''}
          </span>
          {app.siteUrl ? <span className="publish-url mono">{app.siteUrl.replace(/^https?:\/\//, '')}</span> : null}
          <button className="text-btn" onClick={app.openSite}>
            <Icon name="external" size={12} />
            Open testsite
          </button>
        </div>
      ) : null}

      {!app.approved && !app.published ? (
        <div className="publish-hint">
          <Icon name="alert" size={13} />
          Nog niet gepubliceerd: zet in de werkbank op “Klaar voor redactie”. Zonder dat stopt de knop.
        </div>
      ) : null}

      <div className="site-shell">
        <div className="site">
          <div className="site-testbar">
            <strong>TESTSITE</strong>
            <span>alleen gegenereerd door de tool</span>
            <span>geen echte publicatie</span>
            <span>niet van Studio040</span>
          </div>

          <div className="site-nav">
            <div className="site-logo">
              STUDIO<span className="site-logo-dot">040</span>
            </div>
            <nav className="site-menu">
              <span className="is-active">Nieuws</span>
              <span>Internationals</span>
              <span>Kijk en luister</span>
              <span>Studio040</span>
              <span>Adverteren</span>
            </nav>
            <span className="site-region">Kies regio</span>
          </div>

          <article className="site-article">
            <div className="site-topline">
              <span className="site-section">{sectionLabel}</span>
              <div className="site-langs">
                <button className={!isEnglish ? 'is-active' : ''} onClick={() => setLanguage('nl')}>
                  Nederlands
                </button>
                <button className={isEnglish ? 'is-active' : ''} onClick={() => setLanguage('en')}>
                  English
                </button>
              </div>
            </div>

            <h1>{title}</h1>

            <div className="site-byline">
              <span className="site-avatar">040</span>
              <div>
                Redactie Studio040 · {formatLongDate(generatedAt)} · {sectionLabel}
                <em>{readingMinutes} min leestijd</em>
              </div>
            </div>

            <div className="site-media" aria-hidden>
              <span>
                {sectionLabel.toUpperCase()} · STUDIO040
              </span>
            </div>

            <p className="site-lead">{lead}</p>

            <section className="site-brief">
              <h2>{isEnglish ? 'IN SHORT' : 'IN HET KORT'}</h2>
              <ul>
                {bullets.map((bullet, index) => (
                  <li key={index}>
                    <Rich text={bullet} />
                  </li>
                ))}
              </ul>
            </section>

            {body.map((paragraph, index) => (
              <p className="site-paragraph" key={index}>
                {paragraph}
              </p>
            ))}

            <div className="site-ai">

              <p>
                <strong>{isEnglish ? 'Converted with AI assistance.' : 'Met AI-hulp omgezet.'}</strong>{' '}
                {isEnglish
                  ? 'This article was written by the editorial team and converted into this form with our own tool. Editors checked names, places and numbers before publication.'
                  : 'Dit artikel is door de redactie geschreven en met een eigen tool omgezet naar deze vorm. De redactie controleerde namen, plaatsen en getallen voor publicatie.'}
              </p>
            </div>

            {showOrigin ? (
              <section className="site-origin">
                <h3>{isEnglish ? 'Provenance' : 'Herkomst'}</h3>
                <dl>
                  <div>
                    <dt>{isEnglish ? 'Source' : 'Bron'}</dt>
                    <dd>
                      {app.source.sourceName}
                      {app.source.publishedAt ? ` · ${app.source.publishedAt}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>{isEnglish ? 'Model' : 'Model'}</dt>
                    <dd>{meta?.model ?? 'lokaal'}</dd>
                  </div>
                  <div>
                    <dt>{isEnglish ? 'Generated' : 'Gegenereerd'}</dt>
                    <dd>
                      {formatLongDate(generatedAt)} · {formatClock(generatedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt>{isEnglish ? 'Checks' : 'Controle'}</dt>
                    <dd>
                      {okChecks} van {app.checks.length} controles goed
                    </dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{app.approved ? 'Door de redactie goedgekeurd' : 'Concept'}</dd>
                  </div>
                </dl>
                <ul className="origin-checks">
                  {app.checks.map((check) => (
                    <li key={check.id} className={`check-${check.status}`}>
                      <span className="check-dot" />
                      {check.label}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </article>

          <footer className="site-foot">
            <span>Studio040 · testsite</span>
            <span>Deze pagina is niet indexeerbaar en hoort niet bij Studio040.</span>
          </footer>
        </div>
      </div>
    </div>
  )
}
