/**
 * Where each run of a page's text sits on the page, so a cited passage can be shown on the original document.
 *
 * Rules:
 * - Boxes use page units with the origin at the top left, as the page is shown. A box covers the text between
 *   its offsets in the page text of the same revision. (domain/text/document_text.ts)
 * - A passage that covers part of a box is cut at the box's measured character edges when the reader gives them,
 *   and in proportion to the characters it covers when it does not. This is a display aid: the quote, not the
 *   rectangle, is the evidence.
 * @module
 */
import type { Span } from '#domain/text/span'

export type TextBox = Readonly<{
  start: number; end: number; x: number; y: number; width: number; height: number
  /** The run reads right to left, so its first character is at the right edge. */ rtl?: boolean
  /** Where each character starts and the last one ends, as fractions of the width from the reading start. */
  stops?: readonly number[]
}>

export type PageLayout = Readonly<{ number: number; width: number; height: number; boxes: readonly TextBox[] }>

export type Highlight = Readonly<{ page: number; x: number; y: number; width: number; height: number }>

/** The rectangles that show one passage. Empty when the page has no layout or no box overlaps the passage. */
export function highlightOf(layout: readonly PageLayout[], span: Pick<Span, 'page' | 'start' | 'end'>): readonly Highlight[] {
  const page = layout.find(row => row.number === span.page)
  if (!page) return []
  const rects: Highlight[] = []
  for (const box of page.boxes) {
    const from = Math.max(box.start, span.start), to = Math.min(box.end, span.end)
    if (to <= from || box.end <= box.start) continue
    const length = box.end - box.start
    const edge = (at: number) => box.stops?.length === length + 1 ? box.stops[at - box.start] : (at - box.start) / length
    const offset = box.width * edge(from)
    const width = box.width * edge(to) - offset
    const x = box.rtl ? box.x + box.width - offset - width : box.x + offset
    rects.push({ page: page.number, x, y: box.y, width, height: box.height })
  }
  return rects
}
