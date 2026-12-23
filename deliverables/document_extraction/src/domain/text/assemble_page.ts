/**
 * Build one page's text and layout from positioned runs of text, as a PDF text layer or OCR gives them.
 *
 * Rules:
 * - Runs are taken in the order given, which is the reader's reading order.
 * - A run that ends a line, or a run that starts lower on the page, starts a new line. Runs on one line are
 *   joined by a space when they are apart and neither already has one at the join.
 * - Every run with text gets one box over exactly its characters, so a passage can be found on the page.
 *   (domain/text/page_layout.ts)
 * @module
 */
import type { TextBox } from '#domain/text/page_layout'
import type { OcrReading } from '#domain/text/document_text'
import { stripBoilerplate } from '#domain/text/page_quality'

export type TextRun = Readonly<{
  text: string; x: number; y: number; width: number; height: number
  rtl?: boolean
  /** OCR word confidence (0–100) and an optional second reading of the same region. */
  confidence?: number
  retry?: OcrReading['retry']
  /** Measured character edges, as fractions of the width. (domain/text/page_layout.ts) */ stops?: readonly number[]
  /** The reader marked the end of a line after this run. */ endsLine?: boolean
}>

/** Text as a PDF text layer gives it, with the matrix that places it on the page as shown, from the top left. */
type PlacedText = Readonly<{ str: string; width: number; height: number; dir?: string; hasEOL?: boolean }>

/** Every PDF reader builds its runs here, so the app and the evals read the same text from the same file. */
export function placeRun(item: PlacedText, matrix: readonly number[], stops?: readonly number[]): TextRun {
  const [, , c, d, x, y] = matrix
  const height = Math.hypot(c, d) || item.height
  return { text: item.str, x, y: y - height, width: item.width, height, ...(stops ? { stops } : {}),
    ...(item.dir === 'rtl' ? { rtl: true } : {}), ...(item.hasEOL ? { endsLine: true } : {}) }
}

/** Normalize Arabic Presentation Forms-A/B glyphs (common in real Arabic PDFs) to canonical Unicode Arabic. */
const canonicalRun = (text: string) =>
  /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text)
    ? text.replace(/[\uFB50-\uFDFF\uFE70-\uFEFF]+/g, chunk => chunk.normalize('NFKC'))
    : text

export function assemblePage(runs: readonly TextRun[]): Readonly<{
  text: string; boxes: readonly TextBox[]; ocr?: readonly OcrReading[]
}> {
  let text = ''
  const boxes: TextBox[] = []
  const ocr: OcrReading[] = []
  let previous: TextRun | undefined
  for (const rawRun of runs) {
    const runText = rawRun.text ? canonicalRun(rawRun.text) : ''
    const run = runText === rawRun.text ? rawRun : {
      ...rawRun, text: runText,
      ...(rawRun.stops && rawRun.stops.length === runText.length + 1 ? { stops: rawRun.stops } : { stops: undefined }),
    }
    if (previous && text && !text.endsWith('\n')) {
      const lower = run.y > previous.y + Math.max(previous.height, run.height) / 2
      const gap = previous.rtl || run.rtl
        ? Math.max(previous.x - (run.x + run.width), run.x - (previous.x + previous.width))
        : run.x - (previous.x + previous.width)
      if (lower) text += '\n'
      else if (run.text && !/\s$/.test(text) && !/^\s/.test(run.text) && gap > Math.min(previous.height, run.height) * 0.15) text += ' '
    }
    if (run.text) {
      if (run.confidence !== undefined) {
        ocr.push({ start: text.length, end: text.length + run.text.length, confidence: run.confidence,
          ...(run.retry && { retry: run.retry }) })
      }
      boxes.push({ start: text.length, end: text.length + run.text.length, x: run.x, y: run.y,
        width: run.width, height: run.height, ...(run.rtl ? { rtl: true } : {}),
        ...(run.stops?.length === run.text.length + 1 ? { stops: run.stops } : {}) })
      text += run.text
    }
    if (run.endsLine && text && !text.endsWith('\n')) text += '\n'
    previous = run.text || run.endsLine ? run : previous
  }
  return { text: text.replace(/\n+$/, ''), boxes, ...(ocr.length && { ocr }) }
}

/** Arabic when most clean letters on the document are Arabic. */
export function languageOf(text: string): 'en' | 'ar' {
  const cleaned = stripBoilerplate(text)
  const arabic = cleaned.match(/[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/g)?.length ?? 0
  const latin = cleaned.match(/[A-Za-z]/g)?.length ?? 0
  return arabic > latin ? 'ar' : 'en'
}
