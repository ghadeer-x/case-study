/** Bind a facility review to the agreement and evidence visible in this installation. @module */
import type { ObjectView } from '@a27/ontology-sdk/rules'

export function creditWorkContext(view: ObjectView, id: string) {
  const review = view.one('facilities.review_item', id)
  if (!review) return
  const agreement = view.one('facilities.agreement', review.links.agreement)
  const evidence = view.one('facilities.term_evidence', review.links.evidence)
  const letter = view.one('facilities.amendment', evidence?.links.amendment)
  const revision = (evidence?.links.amendment ? letter : agreement)?.values.document_revision
  const { field } = review.values
  const intakeVerified = !!(agreement && evidence && evidence.links.agreement === agreement.id && evidence.values.quote &&
    revision && revision === evidence.values.document_revision && field && field === evidence.values.field &&
    !!review.links.subject && review.links.subject === evidence.links.subject)
  // Even incomplete evidence must keep the agreement bound to its review's release checks.
  return { intakeVerified, related: [agreement, evidence].flatMap(row => row ? [row.id] : []) }
}
