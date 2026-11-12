import type { Article, Check, GenerationMeta, Outputs } from './types'

export type ReelKind = 'intro' | 'stat' | 'quote' | 'outro'

export interface ReelScene {
  kind: ReelKind
  kicker: string
  title: string
  caption: string
}

export interface Reel {
  accent: string
  scenes: ReelScene[]
}

export interface PublishedArticle {
  id: string
  createdAt: string
  article: Article
  outputs: Outputs
  checks: Check[]
  meta: GenerationMeta
  audio: { mime: string; base64: string } | null
  reel: Reel | null
  reelStatus: 'pending' | 'ready' | 'failed'
}

export interface PublishResult {
  id: string
  url: string
}

export interface Job {
  label: string
  progress: number
}
