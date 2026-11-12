import type {
  AppSettings,
  Article,
  AudioState,
  Blocks,
  Check,
  GenerationMeta,
  Outputs,
  Run,
  SettingsPatch,
  View,
} from './types'
import type { Job, PublishResult } from './media-types'

export interface AppModel {
  view: View
  setView: (view: View) => void
  source: Article
  setSource: (article: Article) => void
  loadArticle: (article: Article) => void
  openRun: (run: Run) => void
  outputs: Outputs | null
  blocks: Blocks
  checks: Check[]
  meta: GenerationMeta | null
  busy: boolean
  stage: string
  error: string | null
  approved: boolean
  publishedAt: string | null
  published: PublishResult | null
  publishing: boolean
  reelStatus: 'idle' | 'pending' | 'working' | 'ready' | 'failed'
  job: Job | null
  siteUrl: string
  settings: AppSettings
  audio: AudioState
  hasArticle: boolean
  generate: () => void
  approve: () => void
  publish: () => void
  makeAudio: () => void
  updateOutputs: (patch: Partial<Outputs>) => void
  updateEn: (patch: Partial<Outputs['en']>) => void
  toast: (message: string) => void
  openSettings: () => void
  openArchive: () => void
  openSite: () => void
  saveSettings: (patch: SettingsPatch) => Promise<void>
  copy: (value: string, label?: string) => void
  speakSystem: () => void
  stopSystem: () => void
  systemSpeaking: boolean
}
