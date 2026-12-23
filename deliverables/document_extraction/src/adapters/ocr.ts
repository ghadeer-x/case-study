/**
 * Shared by the browser and the headless PDF reader. Recognition happens on the host.
 * A second pass reads a word in isolation and never changes the first reading or its box.
 * @module
 */
import type { TextRun } from '#domain/text/assemble_page'

/** A4 and Letter fit at 300 DPI. Leave room for the canvas to round both sides up. */
export function ocrScale(width: number, height: number, requested = 300 / 72): number {
  if (![width, height, requested].every(value => Number.isFinite(value) && value > 0)) {
    throw Error('Invalid OCR dimensions')
  }
  return Math.min(requested, 8192 / Math.max(width, height), Math.sqrt(9_000_000 / (width * height)))
}

type Reading = { text: string; confidence: number }
type Word = Reading & { bbox: { x0: number; y0: number; x1: number; y1: number } }
export type OcrBlock = { paragraphs: { is_ltr?: boolean; lines: { words: Word[] }[] }[] }
export type OcrRegion = Readonly<{ x: number; y: number; width: number; height: number; padding: number }>

const score = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0

/** Limit extra work on tables. Prioritize formatted figures and poorly recognized digits over row numbers. */
export async function readOcrWords(blocks: readonly OcrBlock[] | null | undefined, scale: number,
    readLine: (region: OcrRegion) => Promise<Reading>): Promise<readonly TextRun[]> {
  if (!Number.isFinite(scale) || scale <= 0) throw Error('Invalid OCR scale')
  const runs: TextRun[] = []
  const candidates: { index: number; priority: number; region: OcrRegion }[] = []
  for (const block of blocks ?? []) for (const paragraph of block.paragraphs) for (const line of paragraph.lines) {
    for (const [index, word] of line.words.entries()) {
      const { text, bbox: { x0: x, y0: y, x1, y1 } } = word
      const width = Math.max(0, x1 - x), height = Math.max(0, y1 - y)
      const confidence = score(word.confidence)
      const digits = text.match(/\p{Nd}/gu)?.length ?? 0
      // Tesseract cannot scale foreground runs narrower than three pixels.
      if (digits && width >= 3 && height >= 3 && width * height <= 1_000_000) {
        const formatted = digits >= 3 || /[%٪.,٫٬/()]/u.test(text)
        candidates.push({ index: runs.length, priority: (formatted ? 200 : 100) - confidence,
          region: { x, y, width, height, padding: 10 } })
      }
      runs.push({ text, confidence, x: x / scale, y: y / scale, width: width / scale, height: height / scale,
        ...(paragraph.is_ltr === false || /\p{Script=Arabic}/u.test(text) ? { rtl: true } : {}),
        ...(index === line.words.length - 1 && { endsLine: true }) })
    }
  }
  for (const { index, region } of candidates.sort((a, b) => b.priority - a.priority).slice(0, 64)) {
    const result = await readLine(region)
    const text = result.text.trim()
    if (text) runs[index] = { ...runs[index], retry: { text, confidence: score(result.confidence) } }
  }
  return runs
}
