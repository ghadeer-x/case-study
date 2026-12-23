/**
 * Split a document into clauses: numbered paragraphs such as "5." and their lettered parts such as 5(a).
 *
 * Rules:
 * - A paragraph starts at a numbered line, a heading in capitals or after a blank line. Any other line continues the
 *   paragraph, because PDF text wraps at arbitrary words.
 * - Every clause keeps its exact page offsets, so evidence quotes the page and never a cleaned copy.
 * - A numbered clause has a heading when its title ends with a full stop, or stands alone on a line the page did not
 *   have to wrap. A sentence cut by the page width is never a heading.
 * - A clause number is its ID: "5", "5(a)", "12.3(b)". An unnumbered paragraph is "p<page>.<index>".
 * - A paragraph with lettered parts also yields its lead-in ("5/lead") and any text after its last part ("5/tail"),
 *   so every character belongs to exactly one leaf. Rules read leaves; the whole paragraph stays available as the
 *   parent for context, such as the test basis in the lead-in of clause 5.
 *
 * Not here:
 * - A paragraph that continues on the next page. Each page is split on its own. (known gap)
 * @module
 */
import type { Clause } from '#domain/contracts/clause'
import type { DocumentText } from '#domain/text/document_text'
import { asciiDigits } from '#domain/parsers/numbers'

const AR_MONTH_START = String.raw`(?:يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|كانون|شباط|آذار|اذار|نيسان|أيار|ايار|حزيران|تموز|آب|أيلول|ايلول|تشرين)`
/** "5. Covenants", "12.3 The", or "1. التسهيلات", but not a wrapped line starting with a date. */
const NUMBERED = new RegExp(
  String.raw`^(\d{1,3}(?:\.\d{1,3})*)\.?\s+(?!(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+\d{4})(?!${AR_MONTH_START}\s+\d{4})(?=[A-Z("“«\u0600-\u06FF])`,
)
/** "AMENDMENT LETTER" or "SCHEDULE 2", but not a wrapped line that begins with a currency such as "SAR 75". */
const CAPITALS = /^(?:[A-Z]{2,}(?:[ -][A-Z]{2,})* [A-Z]{2,}|[A-Z]{4,} \d+)\b/
/** Arabic article headings such as "المادة الأولى:" or "المادة الثانية:". */
const AR_ARTICLE = /^المادة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|السابعة|الثامنة|التاسعة|العاشرة|الحادية|الثانية|الثالثة|الرابعة|الخامسة|السادسة|\d+)/
const HEADING = /^([A-Z][A-Za-z'’ -]{0,40}?)\.\s/
/** The same title on a line of its own: "4. Repayment & Maturity" or "1. التسهيلات", then the text of the clause. */
const TITLE_LINE = /^([A-Z][A-Za-z0-9'’&/,() -]{0,60}|[\u0600-\u06FF][\u0600-\u06FF0-9'’&/،() -]{0,60}?):?\n\s*(?=["“(«A-Z\u0600-\u06FF0-9])/
/** Words that show a line is part of a sentence. "May" with a capital is the month. */
const IN_SENTENCE = /\b(?:shall|will|must|may|is|are|was|were|has|have|means)\b|(?:,|\b(?:a|an|the|of|to|by|in|on|for|from|with|and|or|any|all|each|its))$/
/** "(a) Leverage…" or "(أ) التسهيل…", but not "paragraph (a) and" or "الفقرة (أ)", which only refers to a part. */
const PART = /(?<=^|[\s:;،,])(?<!\b(?:paragraph|clause)s?\s)(?<!(?:الفقرة|البند)\s)\(([a-z]|[ivx]{1,4}|[أبجدهوز])\)\s/g
const SENTENCE_END = /\.(?=\s+["“«A-Z(\u0600-\u06FF]|\s*$)/g

type Paragraph = { start: number; end: number; number?: string }

function paragraphs(text: string): Paragraph[] {
  const found: Paragraph[] = []
  let current: Paragraph | undefined
  let offset = 0
  for (const line of text.split('\n')) {
    const start = offset + (line.length - line.trimStart().length), end = offset + line.trimEnd().length
    offset += line.length + 1
    const trimmed = line.trim()
    if (!trimmed) { current = undefined; continue }
    const number = NUMBERED.exec(asciiDigits(trimmed))?.[1]
    if (!current || number || CAPITALS.test(trimmed) || AR_ARTICLE.test(trimmed)) {
      current = { start, end, ...(number ? { number } : {}) }
      found.push(current)
    } else current.end = end
  }
  return found
}

/** The lettered parts of one paragraph, each ending where the next begins or at the end of its sentence. */
function parts(text: string) {
  const markers = [...text.matchAll(PART)].map(match => ({ label: match[1], start: match.index }))
  return markers.map((marker, at) => {
    const next = markers[at + 1]
    let end = next ? next.start : text.length
    if (!next) {
      SENTENCE_END.lastIndex = marker.start
      const stop = SENTENCE_END.exec(text)
      if (stop) end = stop.index + 1
    }
    while (end > marker.start && /\s/.test(text[end - 1])) end--
    return { label: marker.label, start: marker.start, end }
  })
}

/** The heading of a numbered clause and where the text after it starts, both within `body`. */
function titled(body: string, widest: number) {
  const inline = HEADING.exec(body)
  if (inline) return { heading: inline[1], end: inline[0].length }
  const alone = TITLE_LINE.exec(body)
  // A line the page wrapped is nearly as long as the longest one. A title stops well before it.
  if (!alone || alone[1].length > widest * 0.7 || IN_SENTENCE.test(alone[1].trimEnd())) return
  return { heading: alone[1].trimEnd(), end: alone[0].length }
}

export function splitClauses(document: DocumentText): Clause[] {
  const clauses: Clause[] = []
  for (const page of document.pages) {
    const widest = Math.max(...page.text.split('\n').map(line => line.trim().length))
    for (const [index, paragraph] of paragraphs(page.text).entries()) {
      const id = paragraph.number ?? `p${page.number}.${index + 1}`
      const text = page.text.slice(paragraph.start, paragraph.end)
      const numMatch = paragraph.number ? NUMBERED.exec(asciiDigits(text)) : null
      const body = numMatch ? text.slice(numMatch[0].length) : text
      const title = paragraph.number ? titled(body, widest) : undefined
      const heading = title?.heading ?? (paragraph.number ? undefined : CAPITALS.exec(text)?.[0])
      const span = (start: number, end: number) =>
        ({ page: page.number, start: paragraph.start + start, end: paragraph.start + end, quote: text.slice(start, end) })
      clauses.push({ id, ...(paragraph.number ? { number: paragraph.number } : {}), ...(heading ? { heading } : {}),
        ...(title ? { bodyStart: text.length - body.length + title.end } : {}), text, span: span(0, text.length) })
      const lettered = parts(text)
      const piece = (suffix: string, start: number, end: number) => {
        while (start < end && /\s/.test(text[start])) start++
        while (end > start && /\s/.test(text[end - 1])) end--
        if (end > start) clauses.push({ id: `${id}/${suffix}`, parent: id, text: text.slice(start, end), span: span(start, end) })
      }
      if (lettered.length) piece('lead', 0, lettered[0].start)
      for (const part of lettered) {
        const quote = text.slice(part.start, part.end)
        const number = paragraph.number ? `${paragraph.number}(${part.label})` : undefined
        clauses.push({ id: `${id}(${part.label})`, ...(number ? { number } : {}), parent: id,
          text: quote, span: span(part.start, part.end) })
      }
      if (lettered.length) piece('tail', lettered.at(-1)!.end, text.length)
    }
  }
  return clauses
}
