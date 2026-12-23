/**
 * An exact passage of a document revision: the evidence behind every proposed value.
 *
 * Rules:
 * - Pages start at 1. Offsets are zero-based with an exclusive end. (blueprints/facilities.yaml, term_evidence)
 * - The quote equals the page text between the offsets. A span that disagrees with its page is refused.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import type { DocumentText } from '#domain/text/document_text'

export type Span = Readonly<{ page: number; start: number; end: number; quote: string }>

/** Cut a span from the document. Refuses a page or range the document does not have. */
export function spanOf(document: DocumentText, page: number, start: number, end: number): Result<Span> {
  const text = document.pages.find(row => row.number === page)?.text
  if (text === undefined || !Number.isInteger(start) || !Number.isInteger(end) ||
      start < 0 || end <= start || end > text.length) return refused('invalid_span')
  return { ok: true, value: { page, start, end, quote: text.slice(start, end) } }
}

/** Check a span that came from elsewhere, such as a stored citation, against the document. */
export function verifySpan(document: DocumentText, span: Span): Result<Span> {
  const cut = spanOf(document, span.page, span.start, span.end)
  return cut.ok && cut.value.quote === span.quote ? cut : refused('invalid_span')
}
