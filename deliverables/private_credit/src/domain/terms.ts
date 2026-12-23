/** Verify the cited terms against their source revision and propose the reviewed price. @module */
import type { Result } from '@a27/core/primitives'

type Review = Readonly<{
  agreement?: unknown; subject?: unknown; field?: unknown; decided_value?: unknown; decision?: unknown; evidence?: unknown
}>
type Evidence = Readonly<{
  agreement?: unknown; subject?: unknown; field?: unknown; value?: unknown; quote?: unknown; document_revision?: unknown
}>
type Correction = Readonly<{ before: string; after: string; evidence: string }>

export function validEvidenceRange(start: unknown, end: unknown) {
  return typeof start === 'number' && Number.isSafeInteger(start) && start >= 0 &&
    typeof end === 'number' && Number.isSafeInteger(end) && end > start
}

/** A term under review may differ from its source until the reviewer issues a decision. Both name the same record and field. */
export function evidenceMatches(review: Review, source: Evidence | undefined, revision: unknown) {
  if (!review.evidence) return review.field !== 'margin_bps'
  return !!source && source.subject === review.subject && source.field === review.field && source.agreement === review.agreement &&
    (!review.decision || source.value === review.decided_value) && typeof source.quote === 'string' &&
    !!source.quote.trim() && typeof revision === 'string' && !!revision && source.document_revision === revision
}

export function marginCorrection(before: unknown, originalEvidence: unknown, review: Review): Result<Correction | null> {
  const { decided_value: after, evidence } = review
  if (typeof before !== 'string' || typeof after !== 'string' || !/^\d+(\.\d+)?$/.test(after) ||
      typeof evidence !== 'string' || !evidence || evidence !== originalEvidence ||
      (before !== after && review.decision !== 'correct')) return { ok:false, error:{ code:'invalid_margin' } }
  return { ok:true, value:before === after ? null : { before, after, evidence } }
}
