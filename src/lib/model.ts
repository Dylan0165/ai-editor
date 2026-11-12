import type { Article, Blocks, ChatMessage, Outputs, RadioLine } from './types'
import type { Reel, ReelKind, ReelScene } from './media-types'
import { computeTimecodes } from './engine'
import { ensureStop, shortenTo, spellForRadio, splitSentences, wordCount } from './text'
import { generateLocal } from './engine'

export const SYSTEM_PROMPT = `Je bent de redactietool van Studio040, de lokale omroep van Eindhoven. Je krijgt één Nederlands nieuwsartikel en maakt daar vier vormen van voor de redactie.

Harde regels:
- Gebruik uitsluitend feiten, namen, plaatsen en bedragen uit de bron. Verzin niets, ook geen details die "logisch" lijken.
- Verander nooit een bedrag, naam, plaats of datum. Reken niets om.
- Schrijf in helder, compact Nederlands. Geen clichés, geen "in een wereld waarin".
- De pushmelding is maximaal 200 tekens, één of twee zinnen, zonder punt aan het eind weg te laten.
- Precies vijf bullets, elk één volledige zin van maximaal 120 tekens.
- De lange tekst is 120 tot 180 woorden, in alinea's, met de belangrijkste feiten en het citaat als dat er is.
- Het radioscript is 4 tot 6 regels, elke regel maximaal 22 woorden, bedragen voluit in woorden, geen afkortingen, geen opsommingstekens.
- De Engelse versie is natuurlijk Engels voor internationale inwoners, met dezelfde feiten en bedragen. De titel is een krantenkop, geen letterlijke vertaling.

Antwoord uitsluitend met geldige JSON in deze vorm:
{
  "title": "kop boven de omgezette tekst",
  "push": "melding van maximaal 200 tekens",
  "bullets": ["vijf", "volledige", "zinnen"],
  "diep": "lange tekst van 120-180 woorden, alinea's gescheiden door \\n\\n",
  "radio": ["regel 1", "regel 2", "regel 3", "regel 4"],
  "en": {
    "title": "English headline",
    "lead": "One-sentence English lead",
    "bullets": ["five", "full", "sentences"],
    "body": "English body, 120-180 words, paragraphs separated by \\n\\n"
  }
}`

export function buildMessages(article: Article): ChatMessage[] {
  const source = article.title ? `Titel: ${article.title}\n\n${article.body}` : article.body
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `Artikel:\n\n${source}` },
  ]
}

function stripFences(content: string): string {
  let text = content.trim()
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  }
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) text = text.slice(start, end + 1)
  return text.trim()
}

interface ModelPayload {
  title?: unknown
  push?: unknown
  bullets?: unknown
  diep?: unknown
  radio?: unknown
  en?: unknown
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => asString(item)).filter(Boolean) : []
}

export function normalizeModelOutput(content: string, article: Article): Outputs {
  const fallback = generateLocal(article, { translate: (input) => input })
  const cleaned = stripFences(content)
  let payload: ModelPayload
  try {
    payload = JSON.parse(cleaned) as ModelPayload
  } catch {
    throw new Error('Het model gaf geen leesbare JSON terug. Probeer het opnieuw.')
  }

  const pushRaw = asString(payload.push, fallback.push)
  const push = ensureStop(pushRaw.length > 200 ? shortenTo(pushRaw, 200, { keepCase: true }) : pushRaw)

  let bullets = asStringArray(payload.bullets).map((bullet) => ensureStop(bullet))
  if (bullets.length < 5) {
    bullets = [...bullets, ...fallback.bullets.filter((bullet) => !bullets.includes(bullet))]
  }
  bullets = bullets.slice(0, 5)

  const diep = asString(payload.diep, fallback.diep)
  const radioSource = asStringArray(payload.radio)
  const radioTexts = (radioSource.length ? radioSource : fallback.radio.map((line) => line.text)).map((line) =>
    spellForRadio(line),
  )
  const radio: RadioLine[] = computeTimecodes(radioTexts)

  const enPayload = (payload.en ?? {}) as Record<string, unknown>
  const en = {
    title: asString(enPayload.title, fallback.en.title).replace(/[.\s]+$/, ''),
    lead: asString(enPayload.lead, fallback.en.lead),
    bullets: asStringArray(enPayload.bullets).slice(0, 5),
    body: asString(enPayload.body, fallback.en.body),
  }
  if (en.bullets.length < 5) {
    en.bullets = [...en.bullets, ...fallback.en.bullets].slice(0, 5)
  }

  const firstSentence = splitSentences(push)[0] ?? push

  return {
    title: asString(payload.title, article.title || fallback.title),
    push,
    bullets,
    diep: wordCount(diep) < 40 ? fallback.diep : diep,
    radio,
    radioWords: radio.reduce((sum, line) => sum + line.words, 0),
    radioSentences: radio.length,
    en: {
      title: en.title,
      lead: en.lead || firstSentence,
      bullets: en.bullets,
      body: wordCount(en.body) < 40 ? fallback.en.body : en.body,
    },
  }
}

// ---------------------------------------------------------------------------
// Reels
// ---------------------------------------------------------------------------

export const REEL_PROMPT = `Je schrijft de scènes voor een korte verticale nieuwsreel (9:16) van Studio040, gemaakt van één artikel.

Antwoord uitsluitend met geldige JSON:
{
  "accent": "#c0271a",
  "scenes": [
    { "kind": "intro", "kicker": "POLITIEK", "title": "korte kop", "caption": "één zin context" },
    { "kind": "stat", "kicker": "IN CIJFERS", "title": "2,4 miljoen euro", "caption": "wat het cijfer betekent" },
    { "kind": "quote", "kicker": "CITAAT", "title": "letterlijk citaat of sterkste zin", "caption": "" },
    { "kind": "outro", "kicker": "STUDIO040", "title": "Lees het hele verhaal", "caption": "AI Editor · Studio040" }
  ]
}

Harde regels:
- Precies vier scènes, in deze volgorde: intro, stat, quote, outro.
- Intro: kicker is de rubriek (max 14 tekens), title is de kop (max 70 tekens), caption is één zin (max 90).
- Stat: title is één bedrag of getal dat letterlijk in het artikel staat (max 18 tekens), caption legt uit waar het bij hoort (max 80).
- Quote: title is een letterlijk citaat uit het artikel; is er geen citaat, gebruik dan de informatiefste zin (max 90 tekens). caption is "aan het woord: naam" als dat bekend is, anders een lege string.
- Outro: title is een korte oproep (max 50), caption noemt Studio040.
- Verzin niets. Geen emoji, geen hashtags, geen aanhalingstekens binnen de waarden.
- De site toont de scènes groot; houd de teksten kort en concreet.`

export function buildReelMessages(article: Article, outputs: Outputs): ChatMessage[] {
  const source = [
    article.title,
    outputs.push,
    ...outputs.bullets,
    outputs.diep,
    article.body,
  ]
    .filter(Boolean)
    .join('\n')
  return [
    { role: 'system', content: REEL_PROMPT },
    { role: 'user', content: source.slice(0, 7000) },
  ]
}

function firstAmount(text: string): string {
  const match = text.match(/€\s?\d[\d.,]*\s?(?:miljoen|miljard|duizend)?|\d[\d.,]*\s?(?:miljoen|miljard|duizend)?\s?(?:euro|pond|dollar)/i)
  return match ? match[0].trim() : ''
}

export function fallbackReel(article: Article, outputs: Outputs, blocks: Blocks): Reel {
  const amount = blocks.geld[0] ?? firstAmount(outputs.diep) ?? firstAmount(outputs.push)
  const quote = blocks.citaat || outputs.bullets[2] || outputs.push
  const kicker = /gemeente|wethouder|raad|coalitie|oppositie/i.test(`${article.title} ${article.body}`)
    ? 'POLITIEK'
    : 'NIEUWS'
  return {
    accent: '#c0271a',
    scenes: [
      {
        kind: 'intro',
        kicker,
        title: shortenTo(outputs.title || article.title, 70, { keepCase: true }),
        caption: shortenTo(outputs.push, 90, { keepCase: true }),
      },
      {
        kind: 'stat',
        kicker: 'IN CIJFERS',
        title: amount || '—',
        caption: shortenTo(outputs.bullets[1] ?? outputs.push, 80, { keepCase: true }),
      },
      {
        kind: 'quote',
        kicker: 'CITAAT',
        title: shortenTo(quote, 90, { keepCase: true }),
        caption: '',
      },
      {
        kind: 'outro',
        kicker: 'STUDIO040',
        title: 'Lees het hele verhaal',
        caption: 'AI Editor · Studio040',
      },
    ],
  }
}

export function normalizeReel(
  content: string,
  article: Article,
  outputs: Outputs,
  blocks: Blocks,
): Reel {
  let payload: { accent?: unknown; scenes?: unknown }
  try {
    payload = JSON.parse(stripFences(content)) as { accent?: unknown; scenes?: unknown }
  } catch {
    throw new Error('Het model gaf geen leesbare reel-scènes terug.')
  }

  const fallback = fallbackReel(article, outputs, blocks)
  const accent =
    typeof payload.accent === 'string' && /^#[0-9a-f]{6}$/i.test(payload.accent)
      ? payload.accent
      : fallback.accent

  const kinds: ReelKind[] = ['intro', 'stat', 'quote', 'outro']
  const raw = Array.isArray(payload.scenes) ? payload.scenes : []
  const scenes: ReelScene[] = []

  for (const [index, item] of raw.slice(0, 4).entries()) {
    if (!item || typeof item !== 'object') continue
    const value = item as Record<string, unknown>
    const title = asString(value.title)
    if (!title) continue
    const kindValue = asString(value.kind).toLowerCase()
    const kind = kinds.includes(kindValue as ReelKind)
      ? (kindValue as ReelKind)
      : (kinds[index] ?? 'intro')
    scenes.push({
      kind,
      kicker: shortenTo(asString(value.kicker, fallback.scenes[index]?.kicker ?? 'STUDIO040'), 22, { keepCase: true }),
      title: shortenTo(title.replace(/["“”]/g, ''), 96, { keepCase: true }),
      caption: shortenTo(asString(value.caption, ''), 96, { keepCase: true }),
    })
  }

  if (scenes.length < 3) return fallback

  const order: Record<ReelKind, number> = { intro: 0, stat: 1, quote: 2, outro: 3 }
  scenes.sort((a, b) => order[a.kind] - order[b.kind])

  const quote = scenes.find((scene) => scene.kind === 'quote')
  if (quote) {
    if (blocks.citaat && !quote.title.toLowerCase().includes(blocks.citaat.toLowerCase())) {
      quote.title = `“${blocks.citaat}”`
    }
    if (!blocks.citaat) {
      quote.kicker = 'UIT HET ARTIKEL'
      quote.caption = ''
      if (wordCount(quote.title) < 7) {
        quote.title = shortenTo(outputs.bullets[2] ?? outputs.push, 96, { keepCase: true })
      }
    }
  }

  for (const kind of kinds) {
    if (!scenes.some((scene) => scene.kind === kind)) {
      const replacement = fallback.scenes.find((scene) => scene.kind === kind)
      if (replacement) scenes.push(replacement)
    }
  }

  return { accent, scenes: scenes.slice(0, 4) }
}
