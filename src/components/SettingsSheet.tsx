import { useEffect, useState } from 'react'
import type { AppModel } from '../lib/app-types'
import type { AppPaths, SettingsPatch, Voice } from '../lib/types'
import { appPaths, clearRuns, voices as fetchVoices } from '../lib/bridge'
import { Button, Icon, Kicker, Modal } from '../components/ui'

const VOICE_MODELS = [
  { id: 'eleven_multilingual_v2', label: 'Multilingual v2 · natuurlijk, meertalig' },
  { id: 'eleven_turbo_v2_5', label: 'Turbo v2.5 · sneller, iets minder warm' },
  { id: 'eleven_flash_v2_5', label: 'Flash v2.5 · snelst, voor bulk' },
]

export function SettingsSheet({ app, open, onClose }: { app: AppModel; open: boolean; onClose: () => void }) {
  const [provider, setProvider] = useState(app.settings.provider)
  const [model, setModel] = useState(app.settings.model)
  const [baseUrl, setBaseUrl] = useState(app.settings.baseUrl)
  const [apiKey, setApiKey] = useState('')
  const [clearModelKey, setClearModelKey] = useState(false)
  const [elevenKey, setElevenKey] = useState('')
  const [clearElevenKey, setClearElevenKey] = useState(false)
  const [voiceId, setVoiceId] = useState(app.settings.eleven.voiceId)
  const [voiceName, setVoiceName] = useState(app.settings.eleven.voiceName)
  const [voiceModel, setVoiceModel] = useState(app.settings.eleven.model)
  const [voiceList, setVoiceList] = useState<Voice[]>([])
  const [loadingVoices, setLoadingVoices] = useState(false)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const [paths, setPaths] = useState<AppPaths | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setProvider(app.settings.provider)
    setModel(app.settings.model)
    setBaseUrl(app.settings.baseUrl)
    setVoiceId(app.settings.eleven.voiceId)
    setVoiceName(app.settings.eleven.voiceName)
    setVoiceModel(app.settings.eleven.model)
    setApiKey('')
    setElevenKey('')
    setClearModelKey(false)
    setClearElevenKey(false)
    setError(null)
    setVoiceError(null)
    void appPaths().then(setPaths).catch(() => setPaths(null))
  }, [open, app.settings])

  function chooseProvider(next: typeof provider) {
    setProvider(next)
    if (next === 'deepseek') {
      setBaseUrl('https://api.deepseek.com')
      if (!model.startsWith('deepseek')) setModel('deepseek-chat')
    }
    if (next === 'custom' && baseUrl === 'https://api.deepseek.com') {
      setBaseUrl('')
      setModel('')
    }
  }

  async function loadVoices() {
    setLoadingVoices(true)
    setVoiceError(null)
    try {
      if (elevenKey.trim()) {
        await app.saveSettings({ elevenKey: elevenKey.trim(), elevenVoice: voiceId, elevenVoiceName: voiceName })
        setElevenKey('')
        setClearElevenKey(false)
      }
      const list = await fetchVoices()
      setVoiceList(list)
      if (!list.length) setVoiceError('Geen stemmen gevonden. Controleer de sleutel.')
      if (list.length && !voiceId) {
        setVoiceId(list[0].id)
        setVoiceName(list[0].name)
      }
    } catch (exception) {
      setVoiceError(exception instanceof Error ? exception.message : String(exception))
    } finally {
      setLoadingVoices(false)
    }
  }

  async function save() {
    setSaving(true)
    setError(null)
    const patch: SettingsPatch = {
      provider,
      model: model.trim(),
      baseUrl: baseUrl.trim(),
      elevenVoice: voiceId,
      elevenVoiceName: voiceName,
      elevenModel: voiceModel,
    }
    if (clearModelKey) patch.apiKey = ''
    else if (apiKey.trim()) patch.apiKey = apiKey.trim()
    if (clearElevenKey) patch.elevenKey = ''
    else if (elevenKey.trim()) patch.elevenKey = elevenKey.trim()

    try {
      await app.saveSettings(patch)
      onClose()
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : String(exception))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} kicker="Instellingen" title="Hoe de tool werkt" wide>
      <div className="settings-grid">
        <section className="settings-section">
          <div className="section-head">
            <Kicker>Model</Kicker>
            <span className={`pill ${app.settings.hasApiKey ? 'pill-ok' : 'pill-warn'}`}>
              {app.settings.hasApiKey ? 'sleutel opgeslagen' : 'geen sleutel'}
            </span>
          </div>
          <p className="section-text">
            Het model maakt de vier vormen en de vertaling. Zonder model werkt de tool lokaal: samenvatten kan dan
            wel, vertalen en inspreken niet op hetzelfde niveau.
          </p>

          <div className="provider-options">
            {(
              [
                { id: 'deepseek', title: 'DeepSeek', note: 'deepseek-chat · snel en goedkoop' },
                { id: 'custom', title: 'Eigen endpoint', note: 'OpenAI-compatibel, bijvoorbeeld lokaal' },
                { id: 'local', title: 'Alleen lokaal', note: 'geen netwerk, geen sleutel' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                className={`provider ${provider === option.id ? 'is-active' : ''}`}
                onClick={() => chooseProvider(option.id)}
                type="button"
              >
                <span className="provider-radio" />
                <span>
                  <strong>{option.title}</strong>
                  <em>{option.note}</em>
                </span>
              </button>
            ))}
          </div>

          {provider !== 'local' ? (
            <>
              {provider === 'custom' ? (
                <label className="field">
                  <span>Base-URL</span>
                  <input
                    value={baseUrl}
                    onChange={(event) => setBaseUrl(event.target.value)}
                    placeholder="https://api.openai.com/v1"
                    spellCheck={false}
                  />
                </label>
              ) : null}
              <label className="field">
                <span>Model</span>
                <input
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder="deepseek-chat"
                  spellCheck={false}
                />
              </label>
              <label className="field">
                <span>API-sleutel</span>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value)
                    setClearModelKey(false)
                  }}
                  placeholder={app.settings.hasApiKey ? '••••••••  opgeslagen' : 'sk-…'}
                  spellCheck={false}
                />
              </label>
              {app.settings.hasApiKey ? (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={clearModelKey}
                    onChange={(event) => {
                      setClearModelKey(event.target.checked)
                      if (event.target.checked) setApiKey('')
                    }}
                  />
                  Sleutel verwijderen
                </label>
              ) : null}
            </>
          ) : (
            <p className="section-note">
              Lokaal gebruikt de extractieve engine. Namen en bedragen komen altijd uit de bron; de Engelse versie is
              een regelgebaseerd concept.
            </p>
          )}
        </section>

        <section className="settings-section">
          <div className="section-head">
            <Kicker>ElevenLabs</Kicker>
            <span className={`pill ${app.settings.eleven.hasKey ? 'pill-ok' : 'pill-warn'}`}>
              {app.settings.eleven.hasKey ? 'gekoppeld' : 'niet gekoppeld'}
            </span>
          </div>
          <p className="section-text">
            Voor het inspreken van het radioscript. De sleutel blijft in de app-config op deze computer staan en gaat
            alleen naar ElevenLabs.
          </p>

          <label className="field">
            <span>API-sleutel</span>
            <input
              type="password"
              value={elevenKey}
              onChange={(event) => {
                setElevenKey(event.target.value)
                setClearElevenKey(false)
              }}
              placeholder={app.settings.eleven.hasKey ? '••••••••  opgeslagen' : 'sk_…'}
              spellCheck={false}
            />
          </label>
          {app.settings.eleven.hasKey ? (
            <label className="check-row">
              <input
                type="checkbox"
                checked={clearElevenKey}
                onChange={(event) => {
                  setClearElevenKey(event.target.checked)
                  if (event.target.checked) setElevenKey('')
                }}
              />
              Sleutel verwijderen
            </label>
          ) : null}

          <div className="voice-picker">
            <label className="field">
              <span>Stem</span>
              <div className="select-row">
                <select
                  value={voiceId}
                  onChange={(event) => {
                    const found = voiceList.find((voice) => voice.id === event.target.value)
                    setVoiceId(event.target.value)
                    setVoiceName(found?.name ?? event.target.value)
                  }}
                >
                  {voiceId && !voiceList.some((voice) => voice.id === voiceId) ? (
                    <option value={voiceId}>{voiceName || voiceId}</option>
                  ) : null}
                  {voiceList.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.name}
                      {voice.description ? ` — ${voice.description}` : ''}
                    </option>
                  ))}
                </select>
                <Button variant="ghost" size="sm" onClick={loadVoices} disabled={loadingVoices}>
                  {loadingVoices ? 'Laden…' : 'Stemmen ophalen'}
                </Button>
              </div>
            </label>
            {voiceError ? <div className="inline-error">{voiceError}</div> : null}
          </div>

          <label className="field">
            <span>Stemmodel</span>
            <select value={voiceModel} onChange={(event) => setVoiceModel(event.target.value)}>
              {VOICE_MODELS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="settings-section">
          <div className="section-head">
            <Kicker>Opslag</Kicker>
          </div>
          <dl className="path-list">
            <div>
              <dt>Config</dt>
              <dd>{paths?.configFile ?? '…'}</dd>
            </div>
            <div>
              <dt>Herkomst</dt>
              <dd>{paths?.runsFile ?? '…'}</dd>
            </div>
            <div>
              <dt>Map</dt>
              <dd>{paths?.dataDir ?? '…'}</dd>
            </div>
          </dl>
          <button
            className="text-btn"
            onClick={async () => {
              if (!window.confirm('Het hele archief met herkomst-records wissen?')) return
              await clearRuns()
              app.toast('Archief gewist')
            }}
          >
            <Icon name="trash" size={13} />
            Archief wissen
          </button>
        </section>

        <section className="settings-section">
          <div className="section-head">
            <Kicker>Over</Kicker>
          </div>
          <dl className="path-list">
            <div>
              <dt>App</dt>
              <dd>AI Editor · 0.1.0</dd>
            </div>
            <div>
              <dt>Voor</dt>
              <dd>Studio040 · sprintdemo 1</dd>
            </div>
            <div>
              <dt>Lokaal</dt>
              <dd>Alles blijft op deze computer, behalve wat je naar het model of ElevenLabs stuurt.</dd>
            </div>
          </dl>
        </section>
      </div>

      {error ? <div className="inline-error">{error}</div> : null}

      <footer className="sheet-foot">
        <span className="micro">Wijzigingen gelden direct voor de volgende keer dat je iets maakt.</span>
        <div className="sheet-actions">
          <Button variant="quiet" onClick={onClose}>
            Annuleren
          </Button>
          <Button variant="primary" onClick={save} disabled={saving}>
            {saving ? 'Opslaan…' : 'Opslaan'}
          </Button>
        </div>
      </footer>
    </Modal>
  )
}
