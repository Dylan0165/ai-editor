import { Fragment, type ReactNode } from 'react'

const RICH_RE =
  /(€\s?[\d.,]+(?:\s?(?:miljoen|miljard|duizend))?|[\d.,]+\s?(?:miljoen|miljard|duizend)?\s?(?:euro|pond|dollar|cent)|\b\d[\d.,]*\b|\b(?:[A-ZÀ-ÖØ-Þ][a-zà-ÿ]{2,})(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-ÿ]{2,})+)/g

export function Rich({ text }: { text: string }): ReactNode {
  const parts: ReactNode[] = []
  let last = 0
  let key = 0
  for (const match of text.matchAll(RICH_RE)) {
    const index = match.index ?? 0
    if (index > last) parts.push(<Fragment key={key++}>{text.slice(last, index)}</Fragment>)
    parts.push(
      <strong key={key++} className="rich-strong">
        {match[0]}
      </strong>,
    )
    last = index + match[0].length
  }
  if (last < text.length) parts.push(<Fragment key={key++}>{text.slice(last)}</Fragment>)
  return <>{parts}</>
}
