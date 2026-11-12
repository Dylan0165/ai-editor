const ABBREVIATIONS = new Set([
  'dhr', 'mevr', 'mw', 'dr', 'prof', 'ir', 'mr', 'drs', 'ing', 'bijv', 'etc', 'ca', 'nr', 'art',
  'zgn', 'bv', 'nv', 'vzw', 'vs', 'st', 'jan', 'feb', 'mrt', 'apr', 'jun', 'jul', 'aug', 'sep',
  'okt', 'nov', 'dec', 'resp', 'incl', 'excl', 'max', 'min', 'ong',
])

const DOTTED_ABBREVIATIONS = /(?:^|\s)(?:o\.a|i\.v\.m|n\.a\.v|m\.b\.t|t\.a\.v|d\.w\.z|z\.g|e\.d|m\.i|v\.w\.t|a\.s|i\.p\.v)\.$/i

export function normalizeText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function paragraphsOf(text: string): string[] {
  return normalizeText(text)
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean)
}

function isAbbreviation(text: string, dotIndex: number): boolean {
  let word = ''
  let j = dotIndex
  while (j >= 0 && /[A-Za-zÀ-ÿ.]/.test(text[j])) {
    word = text[j] + word
    j--
  }
  const trimmed = word.replace(/\.$/, '').toLowerCase()
  if (ABBREVIATIONS.has(trimmed)) return true
  if (DOTTED_ABBREVIATIONS.test(text.slice(Math.max(0, dotIndex - 12), dotIndex + 1))) return true
  if (/^[a-z](\.[a-z])+$/.test(trimmed)) return true
  return false
}

export function splitSentences(text: string): string[] {
  const s = normalizeText(text).replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!s) return []
  const out: string[] = []
  let start = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch !== '.' && ch !== '!' && ch !== '?') continue
    if (ch === '.' && s[i - 1] === '.') continue
    if (ch === '.' && s[i + 1] === '.') continue
    let end = i + 1
    while (end < s.length && /[”’"'’)\]]/.test(s[end])) end++
    const rest = s.slice(end)
    const m = rest.match(/^\s+(\S)/)
    if (!m) continue
    if (!/[A-ZÀ-ÖØ-Þ0-9"“'‘(]/.test(m[1])) continue
    if (ch === '.' && /\d$/.test(s[i - 1] || '') && /^\d/.test(s[end] || '')) continue
    if (isAbbreviation(s, i)) continue
    out.push(s.slice(start, end).trim())
    start = end
    i = end - 1
  }
  const tail = s.slice(start).trim()
  if (tail) out.push(tail)
  return out.filter((sentence) => /[A-Za-zÀ-ÿ0-9]/.test(sentence))
}

export function wordCount(text: string): number {
  const matches = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’\-.,]*/gu)
  return matches ? matches.length : 0
}

const UNITS = [
  'nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf',
  'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien',
]
const TENS = ['', '', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig', 'zeventig', 'tachtig', 'negentig']

function under100(n: number): string {
  if (n < 20) return UNITS[n] ?? String(n)
  const t = Math.floor(n / 10)
  const u = n % 10
  if (!u) return TENS[t]
  const glue = u === 2 || u === 3 ? 'ën' : 'en'
  return `${UNITS[u]}${glue}${TENS[t]}`
}

function under1000(n: number): string {
  const h = Math.floor(n / 100)
  const r = n % 100
  if (!h) return under100(r)
  const head = h === 1 ? 'honderd' : `${under100(h)}honderd`
  return r ? `${head}${under100(r)}` : head
}

export function numberToDutch(value: number): string {
  let n = Math.round(value)
  if (n === 0) return 'nul'
  const parts: string[] = []
  if (n >= 1_000_000_000) {
    const billions = Math.floor(n / 1_000_000_000)
    parts.push(`${numberToDutch(billions)} miljard`)
    n %= 1_000_000_000
  }
  if (n >= 1_000_000) {
    const millions = Math.floor(n / 1_000_000)
    parts.push(`${numberToDutch(millions)} miljoen`)
    n %= 1_000_000
  }
  if (n >= 1000) {
    const thousands = Math.floor(n / 1000)
    parts.push(`${under1000(thousands)}duizend`)
    n %= 1000
  }
  if (n > 0) parts.push(under1000(n))
  return parts.join(' ')
}

export function yearToDutch(year: number): string {
  if (year >= 1900 && year <= 1999) {
    const rest = year % 100
    return `negentienhonderd${rest ? under100(rest) : ''}`
  }
  if (year >= 2000 && year <= 2099) {
    const rest = year % 100
    return `tweeduizend${rest ? under100(rest) : ''}`
  }
  if (year >= 1800 && year < 1900) {
    const rest = year % 100
    return `achttienhonderd${rest ? under100(rest) : ''}`
  }
  return numberToDutch(year)
}

function parseDutchNumber(raw: string): number {
  const clean = raw.replace(/\s/g, '')
  if (clean.includes(',')) {
    const [whole, fraction] = clean.split(',')
    return Number.parseFloat(`${whole.replace(/\./g, '')}.${fraction}`)
  }
  return Number.parseFloat(clean.replace(/\./g, ''))
}

export function spellAmount(raw: string, unit?: string): string {
  let value = parseDutchNumber(raw)
  if (!Number.isFinite(value)) return raw
  if (unit === 'miljoen') value *= 1_000_000
  if (unit === 'miljard') value *= 1_000_000_000
  if (unit === 'duizend') value *= 1000
  if (Number.isInteger(value)) return numberToDutch(value)
  const whole = Math.floor(value)
  const fraction = value - whole
  if (whole > 0 && Math.abs(fraction - 0.5) < 1e-9) return `${numberToDutch(whole)} en een half`
  return `${numberToDutch(whole)} komma ${numberToDutch(Math.round(fraction * 10))}`
}

const SPEAK_RULES: Array<[RegExp, string]> = [
  [/\bdhr\./gi, 'de heer'],
  [/\bmevr\./gi, 'mevrouw'],
  [/\bmw\./gi, 'mevrouw'],
  [/\bdr\./gi, 'dokter'],
  [/\bprof\./gi, 'professor'],
  [/\bbijv\./gi, 'bijvoorbeeld'],
  [/\betc\./gi, 'enzovoort'],
  [/\bo\.a\./gi, 'onder andere'],
  [/\bi\.v\.m\./gi, 'in verband met'],
  [/\bn\.a\.v\./gi, 'naar aanleiding van'],
  [/\bm\.b\.t\./gi, 'met betrekking tot'],
  [/\bt\.a\.v\./gi, 'ter attentie van'],
  [/\bca\./gi, 'ongeveer'],
  [/\bnr\./gi, 'nummer'],
  [/\bart\./gi, 'artikel'],
  [/\bzgn\./gi, 'zogenoemde'],
]

export function spellForRadio(input: string): string {
  let s = input.replace(/\s+/g, ' ').trim()
  s = s.replace(/[“”„"]/g, '').replace(/[‘’]/g, "'")

  s = s.replace(
    /(\d[\d.,]*)\s*(miljoen|miljard|duizend)?\s*(pond|euro|dollar)\s*\(\s*(\d[\d.,]*)\s*(miljoen|miljard|duizend)?\s*(pond|euro|dollar)\s*\)/gi,
    (_m, a: string, ua: string | undefined, c1: string, b: string, ub: string | undefined, c2: string) =>
      `${spellAmount(a, ua)} ${c1}, omgerekend ${spellAmount(b, ub)} ${c2}`,
  )

  for (const [re, replacement] of SPEAK_RULES) s = s.replace(re, replacement)

  s = s.replace(/\s*\((?:[^()]*)\)/g, '')

  s = s.replace(/jaren\s+(\d{2})\b/gi, (_m, d: string) => `jaren ${under100(Number(d))}`)
  s = s.replace(/€\s?(\d[\d.,]*)\s*(miljoen|miljard|duizend)?/gi, (_m, n: string, u?: string) => `${spellAmount(n, u)} euro`)
  s = s.replace(/(\d[\d.,]*)\s*(miljoen|miljard|duizend)?\s*(euro|pond|dollar|cent)\b/gi, (_m, n: string, u: string | undefined, cur: string) => `${spellAmount(n, u)} ${cur}`)
  s = s.replace(/(\d[\d.,]*)\s*(?:%|procent)\b/gi, (_m, n: string) => `${spellAmount(n)} procent`)
  s = s.replace(/\b(\d+)-jarige\b/gi, (_m, n: string) => `${numberToDutch(Number(n))}jarige`)
  s = s.replace(/\b(1[5-9]\d{2}|20\d{2})\b/g, (m) => yearToDutch(Number(m)))
  s = s.replace(/\b(\d{1,4})\b/g, (m) => {
    const n = Number(m)
    return n <= 20 || n % 10 === 0 ? numberToDutch(n) : m
  })

  return s
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function finishSentence(value: string): string {
  let s = value.replace(/[\s,;:–—-]+$/g, '').trim()
  const trailing =
    /\s+(?:de|het|een|van|en|met|voor|op|in|aan|die|dat|zijn|is|wordt|worden|heeft|hebben|maar|om|te|er|ook|nog|als|bij|uit|tijdens|door|vanuit|over|onder|naar|tegen|sinds|tussen|zonder)$/i
  let previous = ''
  while (previous !== s) {
    previous = s
    s = s.replace(trailing, '').replace(/[\s,;:]+$/g, '')
  }
  if (!/[.!?]$/.test(s)) s += '.'
  return s
}

function insideQuotes(text: string, index: number): boolean {
  let count = 0
  for (let i = 0; i < index; i++) {
    if (text[i] === '"' || text[i] === '“') count++
  }
  return count % 2 === 1
}

export function shortenTo(input: string, max: number, opts: { keepCase?: boolean } = {}): string {
  let s = input.trim().replace(/\s+/g, ' ')
  if (s.length <= max) return opts.keepCase ? s : s.charAt(0).toUpperCase() + s.slice(1)

  const withoutParens = s.replace(/\s*\((?:[^()]*)\)/g, '').trim()
  if (withoutParens.length <= max && withoutParens.length > Math.min(40, max * 0.4)) s = withoutParens
  if (s.length <= max) return opts.keepCase ? s : s.charAt(0).toUpperCase() + s.slice(1)

  const floor = Math.min(46, max * 0.35)
  const boundaries = /(?:,\s|;\s|\s(?:maar|terwijl|omdat|waardoor|hoewel|want)\s)/gi
  let clauseCut = -1
  for (const match of s.matchAll(boundaries)) {
    const index = match.index ?? 0
    const end = index + match[0].length
    if (end <= max && end >= floor && !insideQuotes(s, index)) clauseCut = Math.max(clauseCut, end)
  }

  let ppCut = -1
  const prepositional =
    /\s(?:tijdens|in|op|aan|bij|met|voor|van|uit|over|onder|naar|door|om|tegen|sinds|binnen|buiten|volgens|tussen|zonder)\s/gi
  for (const match of s.matchAll(prepositional)) {
    const index = match.index ?? 0
    if (index <= max && index >= floor && !insideQuotes(s, index)) ppCut = Math.max(ppCut, index)
  }

  let out: string
  if (clauseCut > 0) {
    out = s.slice(0, clauseCut)
  } else if (ppCut > 0) {
    out = s.slice(0, ppCut)
  } else {
    let idx = s.lastIndexOf(' ', max - 1)
    if (idx < max * 0.5) idx = max - 1
    out = s.slice(0, idx)
  }
  out = finishSentence(out)
  if (!opts.keepCase) out = out.charAt(0).toUpperCase() + out.slice(1)
  return out
}

export function ensureStop(text: string): string {
  const s = text.trim()
  if (!s) return s
  return /[.!?]$/.test(s) ? s : `${s}.`
}

export function sentenceCase(text: string): string {
  const s = text.trim()
  if (!s) return s
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function tokensOf(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2)
  return new Set(words)
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let shared = 0
  for (const word of a) if (b.has(word)) shared++
  return shared / (a.size + b.size - shared)
}

export function firstSentence(text: string): string {
  const sentences = splitSentences(text)
  return sentences[0] ?? text
}

export function mmss(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function titleFromBody(body: string): string {
  const sentences = splitSentences(body)
  if (!sentences.length) return ''
  return shortenTo(sentences[0], 92, { keepCase: true })
}

export function splitPastedArticle(raw: string): { title: string; body: string } {
  const text = normalizeText(raw)
  if (!text) return { title: '', body: '' }
  const lines = text.split('\n')
  const first = lines[0]?.trim() ?? ''
  const rest = lines.slice(1).join('\n').trim()
  if (first && rest && first.length <= 110 && !/[.!?]$/.test(first)) {
    return { title: first, body: rest }
  }
  return { title: titleFromBody(text), body: text }
}
