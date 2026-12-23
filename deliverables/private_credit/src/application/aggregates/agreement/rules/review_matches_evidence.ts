/** A review names the same term, field and revision as the evidence it decides on. Only code could break it. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'
import { evidenceMatches } from '#domain/terms'

export const reviewMatchesEvidence: Rule<Change<'facilities.review_item'>> = {
  key: 'review_matches_evidence',
  words: null,
  holds: ({ proposed: { values, links }, scope: { view } }) => {
    const source = view.one('facilities.term_evidence', links.evidence)
    const revision = source?.links.amendment
      ? view.one('facilities.amendment', source.links.amendment)?.values.document_revision
      : view.one('facilities.agreement', links.agreement)?.values.document_revision
    return evidenceMatches({ ...values, ...links }, source && { ...source.values, ...source.links }, revision)
  },
}
