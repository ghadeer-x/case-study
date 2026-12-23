/** Where a document states a term: its page, passage and quote. @module */
import type { Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { TermEvidence } from '#domain/facilities'
import { evidenceLocation } from '#domain/rules/evidence_location'
import { evidenceRange } from '#application/aggregates/agreement/rules/evidence_range'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.term_evidence'
const { actions } = suite.facilities.term_evidence
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [links.amendment, links.subject] })

export const termEvidence = {
  object: suite.facilities.term_evidence,
  read: proposed => TermEvidence.from(proposed),
  rules: [evidenceLocation],
  across: [evidenceRange, inReview(terms), sameAgreement(terms)],
  commands: { add_term_evidence: new StateChange(actions.add_term_evidence) },
} satisfies ObjectBinding<K, TermEvidence>
