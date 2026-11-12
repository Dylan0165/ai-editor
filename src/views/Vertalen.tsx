import type { AppModel } from '../lib/app-types'
import { paragraphsOf } from '../lib/text'
import { Button, Icon, Kicker } from '../components/ui'
import { ViewIntro } from '../components/Header'
import { NoOutputs } from '../components/NoOutputs'

export function Vertalen({ app }: { app: AppModel }) {
  const outputs = app.outputs
  if (!outputs) {
    return (
      <NoOutputs
        app={app}
        kicker="Vertalen"
        title="Engels voor de internationale inwoners"
        text="Maak eerst de vier vormen. Daarna staat hier de Engelse versie, klaar om na te lezen."
      />
    )
  }

  const en = outputs.en
  const paragraphs = paragraphsOf(app.source.body)

  return (
    <div className="translate-view">
      <header className="view-head">
        <ViewIntro kicker="Vertalen" title={<>Engels voor de internationale inwoners</>}>
          Namen blijven namen, bedragen blijven bedragen. De tool telt ze na; jij leest het na.
        </ViewIntro>
        <div className="view-actions">
          <Button variant="ghost" onClick={() => app.copy([en.title, '', en.lead, '', ...en.bullets.map((b) => `• ${b}`), '', en.body].join('\n'), 'Engelse concept gekopieerd')}>
            <Icon name="copy" size={14} />
            Kopieer
          </Button>
          <Button variant="primary" onClick={app.generate} disabled={app.busy}>
            <Icon name="refresh" size={14} />
            Opnieuw maken
          </Button>
        </div>
      </header>

      <div className="translate-grid">
        <section className="doc-pane">
          <header className="doc-head">
            <div>
              <Kicker>Nederlands · bron</Kicker>
              <span className="doc-sub mono">{app.source.sourceName}</span>
            </div>
            <span className="pill pill-ok">controle geweest</span>
          </header>
          <article className="doc-read">
            <h2>{app.source.title}</h2>
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </article>
        </section>

        <section className="doc-pane is-en">
          <header className="doc-head">
            <div>
              <Kicker>Engels · concept</Kicker>
              <span className="doc-sub mono">{app.settings.provider === 'local' ? 'lokaal vertaald' : app.settings.model}</span>
            </div>
            <span className="pill pill-warn">concept · niet gepubliceerd</span>
          </header>

          <div className="doc-edit">
            <label className="en-field">
              <span>Kop</span>
              <input
                value={en.title}
                onChange={(event) => app.updateEn({ title: event.target.value })}
                spellCheck={false}
              />
            </label>

            <label className="en-field">
              <span>Lead</span>
              <textarea
                value={en.lead}
                rows={3}
                onChange={(event) => app.updateEn({ lead: event.target.value })}
                spellCheck={false}
              />
            </label>

            <div className="en-field">
              <span>In short</span>
              <div className="en-bullets">
                {en.bullets.map((bullet, index) => (
                  <label key={index} className="en-bullet">
                    <span className="bullet-mark" aria-hidden />
                    <textarea
                      rows={1}
                      value={bullet}
                      onChange={(event) => {
                        const next = [...en.bullets]
                        next[index] = event.target.value
                        app.updateEn({ bullets: next })
                      }}
                      spellCheck={false}
                    />
                  </label>
                ))}
              </div>
            </div>

            <label className="en-field">
              <span>Body</span>
              <textarea
                value={en.body}
                rows={10}
                onChange={(event) => app.updateEn({ body: event.target.value })}
                spellCheck={false}
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  )
}
