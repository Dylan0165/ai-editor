import type { Article, Blocks, EnglishConcept, Outputs, RadioLine } from './types'
import {
  ensureStop,
  firstSentence,
  jaccard,
  mmss,
  numberToDutch,
  paragraphsOf,
  shortenTo,
  spellForRadio,
  splitSentences,
  tokensOf,
  wordCount,
} from './text'

const CUE_WORDS =
  /\b(besluit|besloten|bekend|volgens|miljoen|miljard|euro|pond|procent|verwacht|moet|moeten|krijgt|krijgen|maakte|zegt|stelt|blijkt|onderzoekt|start|stopt|verbiedt|gaat|ging|wil|wordt|worden|heeft|hebben|tekent|opent|sluit|dreigt|waarschuwt)\b/gi

const PLACES = [
  'eindhoven', 'amsterdam', 'rotterdam', 'utrecht', 'den haag', 'tilburg', 'breda', 'helmond',
  'veldhoven', 'best', 'geldrop', 'nuenen', 'waalre', 'son en breugel', 'oirschot', 'boxtel',
  'den bosch', 'oss', 'veghel', 'uden', 'gemert', 'deurne', 'asten', 'someren', 'heeze',
  'doornakkers', 'woensel-noord', 'woensel', 'strijp', 'stratum', 'gestel', 'tongelre',
  'meerhoven', 'aarle-rixtel', 'lieshout', 'mierlo', 'geldrop-mierlo', 'boschdijk',
  'nederland', 'belgië', 'duitsland', 'engeland', 'londen', 'brussel', 'antwerpen',
]

const STOP_PLACE_WORDS = new Set([
  'de', 'het', 'een', 'dit', 'dat', 'zijn', 'haar', 'hun', 'onze', 'we', 'ik', 'hij', 'zij',
  'maar', 'en', 'ook', 'niet', 'wel', 'nog', 'al', 'deze', 'die', 'er', 'daar', 'hier',
  'vorige', 'komstige', 'sprint', 'sprintdemo', 'studio040', 'redactie', 'britse', 'nederlandse',
  'duitse', 'belgische', 'eindhovense', 'amerikaanse', 'engelse', 'franse', 'europese', 'lokale',
  'landelijke', 'provinciale', 'binnenlandse', 'buitenlandse',
])

const PARTIES = ['CDA', 'VVD', 'D66', 'GroenLinks', 'PvdA', 'SP', 'CU', 'SGP', 'PVV', 'FvD', 'BBB', 'Volt', 'JA21', 'DENK']

export interface AnalyzedSentence {
  text: string
  index: number
  paragraph: number
  words: number
  score: number
}

export interface Analysis {
  sentences: AnalyzedSentence[]
  blocks: Blocks
}

function scoreSentence(sentence: string, index: number, titleTokens: Set<string>, words: number): number {
  let score = 0
  if (index === 0) score += 3.6
  else if (index === 1) score += 1.35

  const numbers = (sentence.match(/\d/g) ?? []).length
  score += Math.min(1.8, numbers * 0.45)

  if (/["“][^"”]{10,}/.test(sentence)) score += 1.1

  const withoutFirstWord = sentence.replace(/^[^\p{L}]+/u, '').replace(/^\p{L}+/u, '')
  const capitals = (withoutFirstWord.match(/\b[A-ZÀ-ÖØ-Þ][a-zà-ÿ]{2,}/g) ?? []).length
  score += Math.min(1.1, capitals * 0.22)

  const cues = (sentence.match(CUE_WORDS) ?? []).length
  score += Math.min(0.9, cues * 0.3)

  let overlap = 0
  for (const token of tokensOf(sentence)) if (titleTokens.has(token)) overlap++
  if (titleTokens.size) score += Math.min(1.3, (overlap / titleTokens.size) * 1.5)

  if (words >= 9 && words <= 30) score += 0.6
  else if (words < 6) score -= 1.4
  else if (words > 44) score -= 0.8

  return score
}

export function analyze(article: Article): Analysis {
  const paragraphs = paragraphsOf(article.body)
  const sentences: AnalyzedSentence[] = []
  const titleTokens = tokensOf(article.title)
  paragraphs.forEach((paragraph, paragraphIndex) => {
    for (const text of splitSentences(paragraph)) {
      const words = wordCount(text)
      sentences.push({
        text,
        index: sentences.length,
        paragraph: paragraphIndex,
        words,
        score: 0,
      })
    }
  })
  for (const sentence of sentences) {
    sentence.score = scoreSentence(sentence.text, sentence.index, titleTokens, sentence.words)
  }
  return { sentences, blocks: extractBlocks(article) }
}

function selectSentences(sentences: AnalyzedSentence[], count: number): AnalyzedSentence[] {
  const chosen: AnalyzedSentence[] = []
  const used = new Set<number>()
  if (sentences[0]) {
    chosen.push(sentences[0])
    used.add(0)
  }
  const ranked = [...sentences].sort((a, b) => b.score - a.score)
  for (const sentence of ranked) {
    if (chosen.length >= count) break
    if (used.has(sentence.index)) continue
    const candidateTokens = tokensOf(sentence.text)
    if (chosen.some((existing) => jaccard(tokensOf(existing.text), candidateTokens) > 0.5)) continue
    chosen.push(sentence)
    used.add(sentence.index)
  }
  return chosen
}

function buildPush(sentences: AnalyzedSentence[]): string {
  if (!sentences.length) return ''
  const lead = sentences[0]
  let push = shortenTo(lead.text, 200, { keepCase: true })
  if (push.length < 155 && sentences.length > 1) {
    const candidates = [...sentences.slice(1)].sort((a, b) => b.score - a.score)
    for (const candidate of candidates) {
      if (jaccard(tokensOf(lead.text), tokensOf(candidate.text)) > 0.35) continue
      const combined = `${lead.text} ${candidate.text}`
      if (combined.length <= 200) {
        push = combined
        break
      }
    }
  }
  if (push.length > 200) push = shortenTo(push, 200, { keepCase: true })
  return ensureStop(push)
}

function buildBullets(sentences: AnalyzedSentence[]): string[] {
  const picked = selectSentences(sentences, 5).sort((a, b) => a.index - b.index)
  return picked.map((sentence) => ensureStop(shortenTo(sentence.text, 122, { keepCase: true })))
}

function buildDeep(sentences: AnalyzedSentence[]): string {
  const picked = selectSentences(sentences, 7).sort((a, b) => a.index - b.index)
  const paragraphs = new Map<number, string[]>()
  for (const sentence of picked) {
    const list = paragraphs.get(sentence.paragraph) ?? []
    list.push(sentence.text)
    paragraphs.set(sentence.paragraph, list)
  }
  const blocks: string[] = []
  let total = 0
  for (const [, list] of [...paragraphs.entries()].sort((a, b) => a[0] - b[0])) {
    const text = list.join(' ')
    if (total > 150 && blocks.length >= 2) break
    blocks.push(text)
    total += wordCount(text)
  }
  return blocks.join('\n\n')
}

export function computeTimecodes(texts: string[]): RadioLine[] {
  const lines: RadioLine[] = []
  let cursor = 0
  for (const text of texts) {
    const words = wordCount(text)
    const at = Math.round(cursor)
    lines.push({ at, text, words })
    cursor += words / 2.6
  }
  return lines
}

function splitSpokenLine(text: string): string[] {
  const words = wordCount(text)
  if (words <= 26) return [text]
  const comma = text.lastIndexOf(', ', Math.floor(text.length * 0.62))
  if (comma > text.length * 0.35) {
    return [ensureStop(text.slice(0, comma)), ensureStop(text.slice(comma + 2))]
  }
  return [text]
}

function buildRadio(sentences: AnalyzedSentence[]): { lines: RadioLine[]; words: number; sentences: number } {
  const picked = selectSentences(sentences, 5).sort((a, b) => a.index - b.index)
  const spoken: string[] = []
  let words = 0
  for (const sentence of picked) {
    const line = spellForRadio(sentence.text)
    if (!line) continue
    const addition = wordCount(line)
    if (words + addition > 105 && spoken.length >= 3) break
    spoken.push(...splitSpokenLine(line))
    words += addition
  }
  return { lines: computeTimecodes(spoken), words, sentences: spoken.length }
}

function buildEnglish(
  article: Article,
  push: string,
  bullets: string[],
  diep: string,
  translate: (input: string) => string,
): EnglishConcept {
  const safe = (value: string): string => {
    try {
      const result = translate(value)
      return result && result.trim() ? result.trim() : value
    } catch {
      return value
    }
  }
  const title = safe(article.title).replace(/[.\s]+$/, '')
  const lead = safe(firstSentence(push))
  const englishBullets = bullets.map((bullet) => safe(bullet))
  const body = diep
    .split(/\n{2,}/)
    .map((paragraph) => safe(paragraph))
    .join('\n\n')
  return { title, lead, bullets: englishBullets, body }
}

export interface GenerateOptions {
  translate: (input: string) => string
}

export function generateLocal(article: Article, options: GenerateOptions): Outputs {
  const analysis = analyze(article)
  const { sentences, blocks } = analysis
  const push = buildPush(sentences)
  const bullets = buildBullets(sentences)
  const diep = buildDeep(sentences)
  const radio = buildRadio(sentences)
  const title = article.title || shortenTo(sentences[0]?.text ?? '', 90, { keepCase: true })
  return {
    title,
    push,
    bullets,
    diep,
    radio: radio.lines,
    radioWords: radio.words,
    radioSentences: radio.sentences,
    en: buildEnglish(article, push, bullets, diep, options.translate),
  }
}

const MONEY_RE =
  /(?:€\s?[\d.,]+(?:\s?(?:miljoen|miljard|duizend))?|[\d.,]+\s?(?:miljoen|miljard|duizend)?\s?(?:euro|pond|dollar|cent))/gi

export function extractBlocks(article: Article): Blocks {
  const text = `${article.title}\n${article.body}`
  const sentences = splitSentences(article.body)
  const lead = sentences[0] ?? article.title

  const personRe =
    /\b(?:de heer|mevrouw|wethouder|burgemeester|minister|staatssecretaris|gedeputeerde|professor|commissaris|rechter|officier|directeur|voorzitter|zanger|artiest|acteur|schrijver|speler|trainer)\s+([A-ZÀ-ÖØ-Þ][a-zà-ÿ]+(?:\s+(?:van|van de|van der|van den|de|den|der|ter|ten))*\s+[A-ZÀ-ÖØ-Þ][a-zà-ÿ]+)/g
  const people: string[] = []
  for (const match of text.matchAll(personRe)) {
    if (!people.includes(match[1])) people.push(match[1])
  }

  const orgRe = /\b(gemeente|provincie|omroep|stichting|vereniging|veilinghuis|rechtbank|politie|brandweer)\s+([A-ZÀ-ÖØ-Þ][\w-]+)/g
  const orgs: string[] = []
  for (const match of text.matchAll(orgRe)) {
    const name = `${match[1]} ${match[2]}`
    if (!orgs.some((org) => org.toLowerCase() === name.toLowerCase())) orgs.push(name)
  }
  const parties = PARTIES.filter((party) => new RegExp(`\\b${party}\\b`).test(text))

  const money: string[] = []
  for (const match of text.matchAll(MONEY_RE)) {
    const value = match[0].replace(/\s+/g, ' ').trim()
    if (!money.some((item) => item.toLowerCase() === value.toLowerCase())) money.push(value)
  }

  const places: string[] = []
  const lower = text.toLowerCase()
  for (const place of PLACES) {
    if (new RegExp(`(^|[^\\p{L}])${place}([^\\p{L}]|$)`, 'u').test(lower)) {
      const display = place.replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase())
      if (!places.includes(display)) places.push(display)
    }
  }
  const placeAfterPrep = /(?:in|naar|uit|op|aan|vanuit|rond|buiten)\s+(?:de\s+|het\s+)?([A-ZÀ-ÖØ-Þ][a-zà-ÿ]+(?:-[A-ZÀ-ÖØ-Þ][a-zà-ÿ]+)?)/g
  for (const match of text.matchAll(placeAfterPrep)) {
    const candidate = match[1]
    if (STOP_PLACE_WORDS.has(candidate.toLowerCase())) continue
    if (/se$/.test(candidate)) continue
    if (PLACES.includes(candidate.toLowerCase())) continue
    if (candidate.length < 3) continue
    if (!places.includes(candidate)) places.push(candidate)
  }

  const quoteRe = /[“"]([^“”"]{14,240})[”"]/g
  let quote = ''
  for (const match of text.matchAll(quoteRe)) {
    if (match[1].length > quote.length) quote = match[1].trim()
  }

  const timeRe =
    /\b(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|voorjaar|zomer|najaar|winter|vandaag|gisteren|morgen|begin jaren \d{2}|jaren \d{2}|\d{1,2}:\d{2}|(?:19|20)\d{2})\b/gi
  const timeframes: string[] = []
  for (const match of text.matchAll(timeRe)) {
    const value = match[1].toLowerCase()
    if (!timeframes.includes(value)) timeframes.push(value)
  }

  const followUp =
    sentences.find((sentence) => /\b(volgend jaar|komend|verwacht|moet nog|in het voorjaar|daarna|eerst|onderzoek|sprint)\b/i.test(sentence)) ?? ''

  return {
    wie: [...people, ...orgs, ...parties].slice(0, 4),
    wat: article.title || shortenTo(lead, 70, { keepCase: true }),
    waar: places.slice(0, 4),
    geld: money.slice(0, 4),
    citaat: quote,
    tijdvak: timeframes.slice(0, 4),
    vervolg: followUp ? shortenTo(followUp, 110, { keepCase: true }) : '',
  }
}

export function radioText(outputs: Outputs): string {
  return outputs.radio.map((line) => line.text).join('\n')
}

export function radioDuration(outputs: Outputs): number {
  return outputs.radio.length ? Math.max(...outputs.radio.map((line, index) => {
    const next = outputs.radio[index + 1]
    return next ? next.at : line.at + Math.max(3, Math.round(line.words / 2.6))
  })) : 0
}

export function radioDurationLabel(outputs: Outputs): string {
  return mmss(radioDuration(outputs))
}

export function previewNumber(value: number): string {
  return numberToDutch(value)
}
