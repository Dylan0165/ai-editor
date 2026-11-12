import type { Article, Check, Outputs } from './types'
import { radioDuration } from './engine'
import { wordCount } from './text'

interface Amount {
  value: number
  raw: string
}

function parseNumber(raw: string): number {
  const clean = raw.replace(/\s/g, '')
  const lastComma = clean.lastIndexOf(',')
  const lastDot = clean.lastIndexOf('.')
  if (lastComma > lastDot) {
    const fraction = clean.length - lastComma - 1
    if (fraction === 3 && !clean.includes('.')) return Number.parseFloat(clean.replace(/,/g, ''))
    return Number.parseFloat(clean.replace(/\./g, '').replace(',', '.'))
  }
  if (lastDot > lastComma) {
    const fraction = clean.length - lastDot - 1
    if (fraction === 3) return Number.parseFloat(clean.replace(/[,.]/g, ''))
    return Number.parseFloat(clean.replace(/,/g, ''))
  }
  return Number.parseFloat(clean)
}

function parseAmount(raw: string, unit: string | undefined): number | null {
  let value = parseNumber(raw)
  if (!Number.isFinite(value)) return null
  if (unit === 'miljoen' || unit === 'million') value *= 1_000_000
  if (unit === 'miljard' || unit === 'billion') value *= 1_000_000_000
  if (unit === 'duizend' || unit === 'thousand') value *= 1000
  return Math.round(value * 100) / 100
}

function amountsIn(text: string): Amount[] {
  const results: Amount[] = []
  const re =
    /(?:[€£$]\s?)?(\d[\d.,]*)\s*(miljoen|miljard|duizend|million|billion|thousand)?\s*(euro|pond|dollar|cent|pounds?|dollars?|euros?|%)?\b/gi
  for (const match of text.matchAll(re)) {
    const unit = match[2]?.toLowerCase()
    const currency = match[3]?.toLowerCase()
    if (!unit && !currency) continue
    const value = parseAmount(match[1], unit)
    if (value === null) continue
    results.push({ value, raw: match[0].trim() })
  }
  return results
}

function moneySet(text: string): Map<string, Amount> {
  const map = new Map<string, Amount>()
  for (const amount of amountsIn(text)) {
    const key = amount.value.toFixed(2)
    if (!map.has(key)) map.set(key, amount)
  }
  return map
}

const NAME_STOPWORDS = new Set([
  'De', 'Het', 'Een', 'Dit', 'Dat', 'Die', 'Deze', 'Er', 'Maar', 'En', 'Ook', 'Volgens', 'In',
  'Op', 'Voor', 'Met', 'Na', 'Bij', 'Uit', 'Als', 'Dan', 'Daar', 'Hier', 'Hij', 'Zij', 'Wij',
  'Ik', 'The', 'A', 'An', 'This', 'That', 'These', 'Those', 'In', 'On', 'For', 'With', 'But',
  'And', 'According', 'It', 'They', 'We', 'He', 'She', 'Its', 'Their', 'There', 'Its',
])

function capitalisedNames(text: string): string[] {
  const names: string[] = []
  const sentences = text.split(/(?<=[.!?])\s+/)
  for (const sentence of sentences) {
    const words = sentence.match(/\b[A-ZÀ-ÖØ-Þ][\wÀ-ÿ'’-]+(?:\s+[A-ZÀ-ÖØ-Þ][\wÀ-ÿ'’-]+)*/g) ?? []
    for (const match of words) {
      const first = match.split(/\s+/)[0]
      if (NAME_STOPWORDS.has(first)) {
        const rest = match.split(/\s+/).slice(1).join(' ')
        if (rest.split(/\s+/).length >= 2) names.push(rest)
        continue
      }
      if (match.length < 3) continue
      const startsSentence = sentence.trimStart().startsWith(match)
      if (startsSentence && match.split(/\s+/).length === 1) continue
      names.push(match)
    }
  }
  return [...new Set(names)]
}

export function runChecks(outputs: Outputs, article: Article): Check[] {
  const checks: Check[] = []
  const sourceText = `${article.title}\n${article.body}`

  const pushLength = outputs.push.trim().length
  checks.push({
    id: 'push',
    label: pushLength > 200 ? 'Push te lang' : 'Push binnen 200',
    status: pushLength > 200 ? 'fail' : 'ok',
    detail: `${pushLength} van 200 tekens`,
  })

  checks.push({
    id: 'bullets',
    label: outputs.bullets.length === 5 ? 'Vijf bullets' : 'Bullets ontbreken',
    status: outputs.bullets.length === 5 && outputs.bullets.every((b) => b.trim()) ? 'ok' : 'fail',
    detail: `${outputs.bullets.length} van 5`,
  })

  const sourceAmounts = moneySet(sourceText)
  const outputText = [outputs.push, ...outputs.bullets, outputs.diep].join('\n')
  const outputAmounts = [...moneySet(outputText).values()]
  const invented = outputAmounts.filter((amount) => !sourceAmounts.has(amount.value.toFixed(2)))
  checks.push({
    id: 'money',
    label: invented.length ? 'Bedrag wijkt af' : 'Bedragen kloppen',
    status: invented.length ? 'fail' : 'ok',
    detail: invented.length
      ? `Niet in de bron: ${invented.map((amount) => amount.raw).join(', ')}`
      : `${outputAmounts.length} bedragen naast de bron gelegd`,
  })

  const sourceNames = new Set(capitalisedNames(sourceText).map((name) => name.toLowerCase()))
  const outputNames = capitalisedNames(outputText)
  const unknownNames = outputNames.filter((name) => {
    const lower = name.toLowerCase()
    if (sourceNames.has(lower)) return false
    if (sourceText.toLowerCase().includes(lower)) return false
    return name.split(/\s+/).length <= 3
  })
  checks.push({
    id: 'names',
    label: unknownNames.length ? 'Naam niet in bron' : 'Namen kloppen',
    status: unknownNames.length ? 'warn' : 'ok',
    detail: unknownNames.length
      ? `Controleer: ${unknownNames.slice(0, 3).join(', ')}`
      : 'Alle eigennamen staan in de bron',
  })

  const radioSeconds = radioDuration(outputs)
  checks.push({
    id: 'radio',
    label: radioSeconds > 50 ? 'Audio te lang' : 'Audio past',
    status: radioSeconds > 50 ? 'warn' : 'ok',
    detail: `${outputs.radioWords} woorden · ${outputs.radio.length} regels`,
  })

  const enText = [outputs.en.title, outputs.en.lead, ...outputs.en.bullets, outputs.en.body].join('\n')
  const enAmounts = [...moneySet(enText).values()]
  const enMissing = [...sourceAmounts.values()].filter(
    (amount) => !enAmounts.some((candidate) => Math.abs(candidate.value - amount.value) < 0.01),
  )
  const enFilled = wordCount(outputs.en.body) >= 40 && outputs.en.bullets.length >= 4
  checks.push({
    id: 'english',
    label: !enFilled ? 'Engels onvolledig' : enMissing.length ? 'Engels mist bedrag' : 'Engels compleet',
    status: !enFilled ? 'warn' : enMissing.length ? 'warn' : 'ok',
    detail: !enFilled
      ? 'Concept is korter dan verwacht'
      : enMissing.length
        ? `Niet terug in EN: ${enMissing.map((a) => a.raw).join(', ')}`
        : `${wordCount(outputs.en.body)} woorden`,
  })

  return checks
}

export function overallStatus(checks: Check[]): 'ok' | 'warn' | 'fail' {
  if (checks.some((check) => check.status === 'fail')) return 'fail'
  if (checks.some((check) => check.status === 'warn')) return 'warn'
  return 'ok'
}
