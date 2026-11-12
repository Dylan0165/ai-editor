export type Provider = 'local' | 'deepseek' | 'custom'

export type View = 'werkbank' | 'vertalen' | 'audio' | 'publicatie' | 'wiki'

export interface Article {
  title: string
  body: string
  source: 'voorbeeld' | 'plak' | 'rss'
  sourceName: string
  publishedAt: string | null
  url: string | null
}

export interface Blocks {
  wie: string[]
  wat: string
  waar: string[]
  geld: string[]
  citaat: string
  tijdvak: string[]
  vervolg: string
}

export interface RadioLine {
  at: number
  text: string
  words: number
}

export interface EnglishConcept {
  title: string
  lead: string
  bullets: string[]
  body: string
}

export interface Outputs {
  title: string
  push: string
  bullets: string[]
  diep: string
  radio: RadioLine[]
  radioWords: number
  radioSentences: number
  en: EnglishConcept
}

export type CheckStatus = 'ok' | 'warn' | 'fail'

export interface Check {
  id: string
  label: string
  status: CheckStatus
  detail: string
}

export interface GenerationMeta {
  provider: Provider
  model: string
  ms: number
  at: string
}

export interface Run {
  id: string
  createdAt: string
  article: Article
  blocks: Blocks
  outputs: Outputs
  checks: Check[]
  approved: boolean
  publishedAt: string | null
  meta: GenerationMeta
}

export interface ElevenSettings {
  hasKey: boolean
  voiceId: string
  voiceName: string
  model: string
}

export interface AppSettings {
  provider: Provider
  model: string
  baseUrl: string
  hasApiKey: boolean
  eleven: ElevenSettings
}

export interface SettingsPatch {
  provider?: string
  model?: string
  baseUrl?: string
  apiKey?: string | null
  elevenKey?: string | null
  elevenVoice?: string
  elevenVoiceName?: string
  elevenModel?: string
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface TtsResult {
  mime: string
  audioBase64: string
  chars: number
}

export interface Voice {
  id: string
  name: string
  description: string
  category: string
}

export interface AppPaths {
  dataDir: string
  runsFile: string
  configFile: string
}

export interface AudioState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  url: string | null
  error: string | null
  chars: number
  duration: number
  mode: 'eleven' | 'system' | null
}
