import { useEffect, useRef, useState } from 'react'
import type { AppModel } from '../lib/app-types'
import { radioDurationLabel, radioText } from '../lib/engine'
import { mmss } from '../lib/text'
import { Button, Icon, Kicker } from '../components/ui'
import { ViewIntro } from '../components/Header'
import { NoOutputs } from '../components/NoOutputs'

export function AudioView({ app }: { app: AppModel }) {
  const outputs = app.outputs
  if (!outputs) {
    return (
      <NoOutputs
        app={app}
        kicker="Audio"
        title="Een script om voor te lezen"
        text="Maak eerst de vier vormen. Daarna staat hier het radioscript met tijdcodes, klaar voor de studio."
      />
    )
  }

  const lines = outputs.radio
  const avgWords = lines.length ? Math.round(outputs.radioWords / lines.length) : 0
  const chars = radioText(outputs).length
  const hasKey = app.settings.eleven.hasKey

  return (
    <div className="audio-view">
      <header className="view-head">
        <ViewIntro kicker="Audio" title="Een script om voor te lezen">
          Met tijdcodes, korte zinnen en bedragen voluit. De stem komt van ElevenLabs.
        </ViewIntro>
        <div className="view-actions">
          <Button variant="ghost" onClick={() => app.copy(radioText(outputs), 'Radioscript gekopieerd')}>
            <Icon name="copy" size={14} />
            Kopieer script
          </Button>
        </div>
      </header>

      <div className="audio-grid">
        <section className="script-pane">
          <header className="script-head">
            <div>
              <Kicker>Audioscript</Kicker>
              <span className="doc-sub mono">
                {radioDurationLabel(outputs)} · {lines.length} regels
              </span>
            </div>
            <span className="pill pill-ok">{outputs.radioWords} woorden</span>
          </header>

          <ol className="script-lines">
            {lines.map((line, index) => (
              <li key={index} className="script-line">
                <span className="tc mono">{mmss(line.at)}</span>
                <p>{line.text}</p>
              </li>
            ))}
          </ol>

          <div className="readability">
            <span className="readability-bar" aria-hidden />
            <p>
              <strong>{outputs.radioWords} woorden</strong> in {lines.length} zinnen · gemiddeld {avgWords} woorden per zin
              · bedragen voluit, geen afkortingen
            </p>
          </div>
        </section>

        <aside className="audio-side">
          <div className="voice-card">
            <Kicker>Stem</Kicker>
            <div className="voice-row">
              <span className="voice-avatar">
                <Icon name="volume" size={18} />
              </span>
              <div>
                <strong>{app.settings.eleven.voiceName || 'Nog geen stem gekozen'}</strong>
                <span className="micro">ElevenLabs · {app.settings.eleven.model}</span>
              </div>
              <span className={`pill ${hasKey ? 'pill-ok' : 'pill-warn'}`}>{hasKey ? 'gekoppeld' : 'niet gekoppeld'}</span>
            </div>

            {hasKey ? (
              <Button variant="primary" size="lg" onClick={app.makeAudio} disabled={app.audio.status === 'loading'}>
                {app.audio.status === 'loading' ? (
                  <>
                    <span className="spinner" />
                    Stem inspreken…
                  </>
                ) : (
                  <>
                    <Icon name="volume" size={15} />
                    {app.audio.status === 'ready' ? 'Opnieuw inspreken' : 'Audio maken'}
                  </>
                )}
              </Button>
            ) : (
              <Button variant="primary" size="lg" onClick={app.openSettings}>
                ElevenLabs koppelen
                <Icon name="arrow" size={14} />
              </Button>
            )}

            {app.audio.status === 'error' ? <div className="inline-error">{app.audio.error}</div> : null}
            {app.audio.url ? <Player url={app.audio.url} /> : null}

            <div className="voice-actions">
              <button className="text-btn" onClick={app.openSettings}>
                Stem of model wijzigen
              </button>
              <span className="dot-sep" />
              <button className="text-btn" onClick={app.systemSpeaking ? app.stopSystem : app.speakSystem}>
                <Icon name="play" size={12} />
                {app.systemSpeaking ? 'Stop systeemstem' : 'Systeemstem (demo)'}
              </button>
            </div>
          </div>

          <div className="cost-card">
            <Kicker>Verbruik</Kicker>
            <div className="cost-value mono">{chars.toLocaleString('nl-NL')} tekens</div>
            <p>Elke keer dat je opnieuw inspreekt, wordt het script opnieuw naar ElevenLabs gestuurd en met je tegoed verrekend.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Player({ url }: { url: string }) {
  const ref = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const audio = ref.current
    if (!audio) return
    const onTime = () => setTime(audio.currentTime)
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
    const onEnd = () => setPlaying(false)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('ended', onEnd)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('ended', onEnd)
    }
  }, [url])

  const progress = duration ? time / duration : 0

  function toggle() {
    const audio = ref.current
    if (!audio) return
    if (audio.paused) {
      void audio.play()
      setPlaying(true)
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  function seek(event: React.MouseEvent<HTMLDivElement>) {
    const audio = ref.current
    if (!audio || !duration) return
    const rect = event.currentTarget.getBoundingClientRect()
    audio.currentTime = ((event.clientX - rect.left) / rect.width) * duration
  }

  return (
    <div className="player">
      <audio ref={ref} src={url} preload="metadata" className="sr-audio" />
      <button className="play-btn" onClick={toggle} aria-label={playing ? 'Pauzeren' : 'Afspelen'}>
        <Icon name={playing ? 'pause' : 'play'} size={15} />
      </button>
      <div className="wave" onClick={seek} role="presentation">
        {Array.from({ length: 44 }).map((_, index) => {
          const height = 4 + Math.abs(Math.sin(index * 1.37)) * 20
          return (
            <span
              key={index}
              className={index / 44 <= progress ? 'is-played' : ''}
              style={{ height: `${height}px` }}
            />
          )
        })}
      </div>
      <span className="time mono">
        {mmss(time)} / {mmss(duration)}
      </span>
    </div>
  )
}
