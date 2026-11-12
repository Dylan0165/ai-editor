import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AppSettings,
  Article,
  AudioState,
  Check,
  GenerationMeta,
  Outputs,
  Run,
  SettingsPatch,
  View,
} from './lib/types'
import type { Job, PublishResult, PublishedArticle } from './lib/media-types'
import type { AppModel } from './lib/app-types'
import { SAMPLE_EINDHOVEN } from './lib/samples'
import { buildMessages, buildReelMessages, fallbackReel, normalizeModelOutput, normalizeReel } from './lib/model'
import { generateLocal, extractBlocks, radioText } from './lib/engine'
import { runChecks } from './lib/checks'
import { translateNlToEn } from './lib/translate'
import {
  attachReel,
  chat,
  listRuns,
  loadSettings,
  openSite,
  publishArticle,
  saveRun,
  saveSettings,
  siteUrl,
  tts,
} from './lib/bridge'
import { copyText, sleep } from './lib/format'
import { Header } from './components/Header'
import { ProgressBar, Toast } from './components/ui'
import { SettingsSheet } from './components/SettingsSheet'
import { ArchiveSheet } from './components/ArchiveSheet'
import { Werkbank } from './views/Werkbank'
import { Vertalen } from './views/Vertalen'
import { AudioView } from './views/AudioView'
import { Publicatie } from './views/Publicatie'
import { Wiki } from './views/Wiki'

const STAGES = ['Blokken ophalen', 'Kern eruit halen', 'Vier vormen maken', 'Namen en bedragen tellen']

const DEFAULT_SETTINGS: AppSettings = {
  provider: 'deepseek',
  model: 'deepseek-chat',
  baseUrl: 'https://api.deepseek.com',
  hasApiKey: false,
  eleven: { hasKey: false, voiceId: '', voiceName: '', model: 'eleven_multilingual_v2' },
}

const IDLE_AUDIO: AudioState = {
  status: 'idle',
  url: null,
  error: null,
  chars: 0,
  duration: 0,
  mode: null,
}

export default function App() {
  const [view, setView] = useState<View>('werkbank')
  const [source, setSource] = useState<Article>({ ...SAMPLE_EINDHOVEN })
  const [outputs, setOutputs] = useState<Outputs | null>(null)
  const [checks, setChecks] = useState<Check[]>([])
  const [meta, setMeta] = useState<GenerationMeta | null>(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [approved, setApproved] = useState(false)
  const [publishedAt, setPublishedAt] = useState<string | null>(null)
  const [published, setPublished] = useState<PublishResult | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [reelStatus, setReelStatus] = useState<'idle' | 'pending' | 'working' | 'ready' | 'failed'>('idle')
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [audio, setAudio] = useState<AudioState>(IDLE_AUDIO)
  const [systemSpeaking, setSystemSpeaking] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [job, setJob] = useState<Job | null>(null)
  const [site, setSite] = useState('')

  const runIdRef = useRef<string>(crypto.randomUUID())
  const toastTimer = useRef<number | undefined>(undefined)
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null)

  const blocks = useMemo(() => extractBlocks(source), [source])
  const hasArticle = source.body.trim().length > 0

  useEffect(() => {
    loadSettings()
      .then(setSettings)
      .catch(() => {
        /* eerste start: standaardinstellingen */
      })
    listRuns()
      .then(() => {
        /* archief wordt lui geladen door de sheet */
      })
      .catch(() => undefined)
    siteUrl()
      .then(setSite)
      .catch(() => setSite(''))
  }, [])

  const toast = useCallback((message: string) => {
    setToastMessage(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMessage(null), 2800)
  }, [])

  const finishJob = useCallback(() => {
    setJob((current) => (current ? { ...current, progress: 100 } : current))
    window.setTimeout(() => setJob(null), 700)
  }, [])

  useEffect(() => {
    if (!job || job.progress >= 100) return
    const timer = window.setInterval(() => {
      setJob((current) => {
        if (!current || current.progress >= 100) return current
        const remaining = 94 - current.progress
        return { ...current, progress: Math.min(94, current.progress + Math.max(0.7, remaining * 0.06)) }
      })
    }, 140)
    return () => window.clearInterval(timer)
  }, [job?.label, job === null])

  const generate = useCallback(async () => {
    if (!source.body.trim() || busy) return
    setBusy(true)
    setStage(STAGES[0])
    setError(null)
    setOutputs(null)
    setChecks([])
    setMeta(null)
    setApproved(false)
    setPublishedAt(null)
    setPublished(null)
    setReelStatus('idle')
    setAudio(IDLE_AUDIO)
    setJob({ label: 'Vier vormen maken', progress: 6 })
    runIdRef.current = crypto.randomUUID()
    const started = performance.now()
    let computeMs = 0
    let timer: number | undefined

    try {
      let next: Outputs
      if (settings.provider === 'local') {
        await sleep(260)
        setStage(STAGES[1])
        await sleep(240)
        setStage(STAGES[2])
        const computeStart = performance.now()
        next = generateLocal(source, { translate: translateNlToEn })
        computeMs = performance.now() - computeStart
        await sleep(200)
      } else {
        let index = 0
        timer = window.setInterval(() => {
          index = Math.min(2, index + 1)
          setStage(STAGES[index])
        }, 1250)
        const computeStart = performance.now()
        const content = await chat(buildMessages(source))
        setStage(STAGES[2])
        next = normalizeModelOutput(content, source)
        computeMs = performance.now() - computeStart
        await sleep(180)
      }

      setStage(STAGES[3])
      const nextChecks = runChecks(next, source)
      setOutputs(next)
      setChecks(nextChecks)
      setMeta({
        provider: settings.provider,
        model: settings.provider === 'local' ? 'lokaal' : settings.model,
        ms: Math.round(computeMs || performance.now() - started),
        at: new Date().toISOString(),
      })
      finishJob()
      await sleep(280)
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : String(exception))
      setJob(null)
    } finally {
      if (timer) window.clearInterval(timer)
      setBusy(false)
      setStage('')
    }
  }, [source, busy, settings, finishJob])

  const loadArticle = useCallback((article: Article) => {
    setSource(article)
    setOutputs(null)
    setChecks([])
    setMeta(null)
    setApproved(false)
    setPublishedAt(null)
    setPublished(null)
    setReelStatus('idle')
    setError(null)
    setAudio(IDLE_AUDIO)
    runIdRef.current = crypto.randomUUID()
    setView('werkbank')
  }, [])

  const openRun = useCallback((run: Run) => {
    setSource(run.article)
    setOutputs(run.outputs)
    setChecks(run.checks ?? [])
    setMeta(run.meta)
    setApproved(Boolean(run.approved))
    setPublishedAt(run.publishedAt)
    setPublished(null)
    setReelStatus('idle')
    setAudio(IDLE_AUDIO)
    setError(null)
    runIdRef.current = run.id
    setView('werkbank')
  }, [])

  const persist = useCallback(
    async (nextApproved: boolean, nextPublished: string | null) => {
      if (!outputs || !meta) return
      const run: Run = {
        id: runIdRef.current,
        createdAt: meta.at,
        article: source,
        blocks,
        outputs,
        checks,
        approved: nextApproved,
        publishedAt: nextPublished,
        meta,
      }
      try {
        await saveRun(run)
      } catch (exception) {
        toast(exception instanceof Error ? exception.message : 'Opslaan van de herkomst lukte niet')
      }
    },
    [outputs, meta, source, blocks, checks, toast],
  )

  const approve = useCallback(async () => {
    if (!outputs || !meta) return
    if (!approved && checks.some((check) => check.status === 'fail')) return
    const next = !approved
    setApproved(next)
    await persist(next, next ? null : publishedAt)
    toast(next ? 'Herkomst vastgelegd · klaar voor publicatie' : 'Goedkeuring ingetrokken')
  }, [outputs, meta, approved, checks, persist, publishedAt, toast])

  const publish = useCallback(async () => {
    if (!approved || published || !outputs || !meta || publishing) return
    setPublishing(true)
    setReelStatus('pending')
    setJob({ label: 'Artikel publiceren', progress: 8 })

    try {
      const audioMatch = audio.url?.match(/^data:([^;]+);base64,(.+)$/)
      const payload: PublishedArticle = {
        id: runIdRef.current,
        createdAt: new Date().toISOString(),
        article: source,
        outputs,
        checks,
        meta,
        audio: audioMatch ? { mime: audioMatch[1], base64: audioMatch[2] } : null,
        reel: null,
        reelStatus: 'pending',
      }
      const result = await publishArticle(payload)
      setPublished(result)
      setPublishedAt(new Date().toISOString())
      setJob({ label: 'Reel maken', progress: 6 })
      setReelStatus('working')
      toast('Artikel staat op de testsite')

      try {
        const content = await chat(buildReelMessages(source, outputs))
        const reel = normalizeReel(content, source, outputs, blocks)
        await attachReel(result.id, reel)
        setReelStatus('ready')
        finishJob()
        toast('Reel staat ook op de site')
      } catch {
        const reel = fallbackReel(source, outputs, blocks)
        await attachReel(result.id, reel)
        setReelStatus('ready')
        finishJob()
        toast('Reel gemaakt (vereenvoudigde versie)')
      }
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : String(exception))
      setJob(null)
      setReelStatus('failed')
      toast('Publiceren lukte niet')
    } finally {
      setPublishing(false)
    }
  }, [approved, published, outputs, meta, publishing, audio, source, checks, blocks, toast, finishJob])

  const updateOutputs = useCallback(
    (patch: Partial<Outputs>) => {
      if (!outputs) return
      const next = { ...outputs, ...patch }
      setOutputs(next)
      setChecks(runChecks(next, source))
      setApproved(false)
    },
    [outputs, source],
  )

  const updateEn = useCallback(
    (patch: Partial<Outputs['en']>) => {
      if (!outputs) return
      const next = { ...outputs, en: { ...outputs.en, ...patch } }
      setOutputs(next)
      setChecks(runChecks(next, source))
      setApproved(false)
    },
    [outputs, source],
  )

  const makeAudio = useCallback(async () => {
    if (!outputs) return
    setAudio({ ...IDLE_AUDIO, status: 'loading', mode: 'eleven' })
    try {
      const result = await tts(radioText(outputs))
      setAudio({
        status: 'ready',
        url: `data:${result.mime};base64,${result.audioBase64}`,
        error: null,
        chars: result.chars,
        duration: 0,
        mode: 'eleven',
      })
    } catch (exception) {
      setAudio({
        ...IDLE_AUDIO,
        status: 'error',
        error: exception instanceof Error ? exception.message : String(exception),
        mode: 'eleven',
      })
    }
  }, [outputs])

  const speakSystem = useCallback(() => {
    if (!outputs || typeof window.speechSynthesis === 'undefined') return
    const text = radioText(outputs)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'nl-NL'
    utterance.rate = 0.98
    const dutchVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith('nl'))
    if (dutchVoice) utterance.voice = dutchVoice
    utterance.onend = () => setSystemSpeaking(false)
    utterance.onerror = () => setSystemSpeaking(false)
    utterRef.current = utterance
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
    setSystemSpeaking(true)
  }, [outputs])

  const stopSystem = useCallback(() => {
    window.speechSynthesis?.cancel()
    setSystemSpeaking(false)
  }, [])

  const copy = useCallback(
    async (value: string, label = 'Gekopieerd') => {
      const ok = await copyText(value)
      toast(ok ? label : 'Kopiëren lukte niet')
    },
    [toast],
  )

  const saveSettingsAction = useCallback(
    async (patch: SettingsPatch) => {
      const next = await saveSettings(patch)
      setSettings(next)
      toast('Instellingen opgeslagen')
    },
    [toast],
  )

  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const openArchive = useCallback(() => setArchiveOpen(true), [])

  const openTestsite = useCallback(() => {
    openSite()
      .then((url) => {
        setSite(url)
        toast('Testsite geopend')
      })
      .catch((exception) => toast(exception instanceof Error ? exception.message : 'Kon de testsite niet openen'))
  }, [toast])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const modifier = event.metaKey || event.ctrlKey
      if (modifier && event.key === 'Enter') {
        event.preventDefault()
        if (event.shiftKey) {
          void approve()
        } else {
          void generate()
        }
      }
      if (modifier && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        void publish()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [generate, publish, approve])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      if (utterRef.current) window.speechSynthesis?.cancel()
    }
  }, [])

  const app: AppModel = {
    view,
    setView,
    source,
    setSource,
    loadArticle,
    openRun,
    outputs,
    blocks,
    checks,
    meta,
    busy,
    stage,
    error,
    approved,
    publishedAt,
    published,
    publishing,
    reelStatus,
    job,
    siteUrl: site,
    settings,
    audio,
    hasArticle,
    generate,
    approve,
    publish,
    makeAudio,
    updateOutputs,
    updateEn,
    toast,
    openSettings,
    openArchive,
    openSite: openTestsite,
    saveSettings: saveSettingsAction,
    copy,
    speakSystem,
    stopSystem,
    systemSpeaking,
  }

  return (
    <div className="app">
      <Header app={app} />
      {job ? <ProgressBar label={job.label} progress={job.progress} /> : null}

      <main className="app-main">
        <div className="view" key={view}>
          {view === 'werkbank' ? <Werkbank app={app} /> : null}
          {view === 'vertalen' ? <Vertalen app={app} /> : null}
          {view === 'audio' ? <AudioView app={app} /> : null}
          {view === 'publicatie' ? <Publicatie app={app} /> : null}
          {view === 'wiki' ? <Wiki app={app} /> : null}
        </div>
      </main>

      <SettingsSheet app={app} open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ArchiveSheet app={app} open={archiveOpen} onClose={() => setArchiveOpen(false)} />
      <Toast message={toastMessage} />
    </div>
  )
}
