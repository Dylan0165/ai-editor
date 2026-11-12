import { invoke } from '@tauri-apps/api/core'
import type {
  AppPaths,
  AppSettings,
  ChatMessage,
  Run,
  SettingsPatch,
  TtsResult,
  Voice,
} from './types'
import type { PublishedArticle, PublishResult, Reel } from './media-types'

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const LS_SETTINGS = 'storyblocks.settings.v1'
const LS_RUNS = 'storyblocks.runs.v1'

interface BrowserSettings {
  provider: string
  model: string
  baseUrl: string
  apiKey: string
  eleven: { key: string; voiceId: string; voiceName: string; model: string }
}

const BROWSER_DEFAULTS: BrowserSettings = {
  provider: 'deepseek',
  model: 'deepseek-chat',
  baseUrl: 'https://api.deepseek.com',
  apiKey: '',
  eleven: { key: '', voiceId: 'onwK4e9ZLuTAKqWW03F9', voiceName: 'Daniel — Steady Broadcaster', model: 'eleven_multilingual_v2' },
}

function readBrowserSettings(): BrowserSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS)
    if (!raw) return { ...BROWSER_DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<BrowserSettings>
    return {
      ...BROWSER_DEFAULTS,
      ...parsed,
      eleven: { ...BROWSER_DEFAULTS.eleven, ...(parsed.eleven ?? {}) },
    }
  } catch {
    return { ...BROWSER_DEFAULTS }
  }
}

function writeBrowserSettings(next: BrowserSettings): void {
  localStorage.setItem(LS_SETTINGS, JSON.stringify(next))
}

function viewOf(browser: BrowserSettings): AppSettings {
  return {
    provider: (browser.provider as AppSettings['provider']) ?? 'deepseek',
    model: browser.model,
    baseUrl: browser.baseUrl,
    hasApiKey: Boolean(browser.apiKey),
    eleven: {
      hasKey: Boolean(browser.eleven.key),
      voiceId: browser.eleven.voiceId,
      voiceName: browser.eleven.voiceName,
      model: browser.eleven.model,
    },
  }
}

export async function loadSettings(): Promise<AppSettings> {
  if (isTauri) return invoke<AppSettings>('get_settings')
  return viewOf(readBrowserSettings())
}

export async function saveSettings(patch: SettingsPatch): Promise<AppSettings> {
  if (isTauri) return invoke<AppSettings>('save_settings', { patch })
  const current = readBrowserSettings()
  const next: BrowserSettings = {
    ...current,
    provider: patch.provider ?? current.provider,
    model: patch.model ?? current.model,
    baseUrl: patch.baseUrl ?? current.baseUrl,
    apiKey: patch.apiKey === undefined || patch.apiKey === null ? current.apiKey : patch.apiKey,
    eleven: {
      ...current.eleven,
      key: patch.elevenKey === undefined || patch.elevenKey === null ? current.eleven.key : patch.elevenKey,
      voiceId: patch.elevenVoice ?? current.eleven.voiceId,
      voiceName: patch.elevenVoiceName ?? current.eleven.voiceName,
      model: patch.elevenModel ?? current.eleven.model,
    },
  }
  writeBrowserSettings(next)
  return viewOf(next)
}

export async function chat(messages: ChatMessage[]): Promise<string> {
  if (isTauri) return invoke<string>('chat', { messages })
  const browser = readBrowserSettings()
  if (!browser.apiKey) throw new Error('Er is nog geen modelsleutel ingesteld.')
  const base = browser.baseUrl.replace(/\/$/, '')
  const url = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/chat/completions`
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${browser.apiKey}`,
    },
    body: JSON.stringify({
      model: browser.model,
      messages,
      temperature: 0.2,
      stream: false,
    }),
  })
  if (!response.ok) throw new Error(`Model gaf ${response.status}: ${(await response.text()).slice(0, 200)}`)
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> }
  const content = data.choices?.[0]?.message?.content
  if (!content) throw new Error('Het model gaf een leeg antwoord.')
  return content
}

export async function tts(text: string): Promise<TtsResult> {
  if (isTauri) return invoke<TtsResult>('eleven_tts', { text })
  const browser = readBrowserSettings()
  if (!browser.eleven.key) throw new Error('ElevenLabs is nog niet gekoppeld.')
  const voice = browser.eleven.voiceId
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': browser.eleven.key,
    },
    body: JSON.stringify({
      text,
      model_id: browser.eleven.model,
      voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true },
    }),
  })
  if (!response.ok) throw new Error(`ElevenLabs gaf ${response.status}: ${(await response.text()).slice(0, 200)}`)
  const buffer = await response.arrayBuffer()
  let binary = ''
  const bytes = new Uint8Array(buffer)
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return { mime: 'audio/mpeg', audioBase64: btoa(binary), chars: text.length }
}

export async function voices(): Promise<Voice[]> {
  if (isTauri) return invoke<Voice[]>('eleven_voices')
  return []
}

export async function saveRun(run: Run): Promise<void> {
  if (isTauri) {
    await invoke('save_run', { run })
    return
  }
  const runs = await listRuns()
  localStorage.setItem(LS_RUNS, JSON.stringify([run, ...runs.filter((item) => item.id !== run.id)].slice(0, 60)))
}

export async function listRuns(): Promise<Run[]> {
  if (isTauri) return invoke<Run[]>('list_runs')
  try {
    return JSON.parse(localStorage.getItem(LS_RUNS) ?? '[]') as Run[]
  } catch {
    return []
  }
}

export async function clearRuns(): Promise<void> {
  if (isTauri) {
    await invoke('clear_runs')
    return
  }
  localStorage.removeItem(LS_RUNS)
}

export async function appPaths(): Promise<AppPaths> {
  if (isTauri) return invoke<AppPaths>('app_paths')
  return { dataDir: 'browser (localStorage)', runsFile: '—', configFile: '—' }
}

export async function openUrl(url: string): Promise<void> {
  if (isTauri) {
    await invoke('open_url', { url })
    return
  }
  window.open(url, '_blank', 'noopener')
}

const LS_PUBLISHED = 'storyblocks.published.v1'

function readBrowserPublished(): PublishedArticle[] {
  try {
    return JSON.parse(localStorage.getItem(LS_PUBLISHED) ?? '[]') as PublishedArticle[]
  } catch {
    return []
  }
}

export async function publishArticle(payload: PublishedArticle): Promise<PublishResult> {
  if (isTauri) return invoke<PublishResult>('publish_article', { payload })
  const list = readBrowserPublished()
  const next = [payload, ...list.filter((item) => item.id !== payload.id)].slice(0, 50)
  localStorage.setItem(LS_PUBLISHED, JSON.stringify(next))
  return { id: payload.id, url: `http://127.0.0.1:8787/#/artikel/${payload.id}` }
}

export async function attachReel(id: string, reel: Reel): Promise<void> {
  if (isTauri) {
    await invoke('attach_reel', { id, reel })
    return
  }
  const list = readBrowserPublished().map((item) =>
    item.id === id ? { ...item, reel, reelStatus: 'ready' as const } : item,
  )
  localStorage.setItem(LS_PUBLISHED, JSON.stringify(list))
}

export async function listPublished(): Promise<PublishedArticle[]> {
  if (isTauri) return invoke<PublishedArticle[]>('list_published')
  return readBrowserPublished()
}

export async function siteUrl(): Promise<string> {
  if (isTauri) return invoke<string>('site_url')
  return 'http://127.0.0.1:8787'
}

export async function openSite(): Promise<string> {
  if (isTauri) return invoke<string>('open_site')
  const url = 'http://127.0.0.1:8787'
  window.open(url, '_blank', 'noopener')
  return url
}
