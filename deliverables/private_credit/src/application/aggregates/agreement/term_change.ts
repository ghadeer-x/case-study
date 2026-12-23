/** A change a letter makes to one term: a margin, a commitment or a maturity. @module */
import type { Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { TermChange } from '#domain/facilities'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import { marginNotNegative } from '#domain/rules/margin_not_negative'
import { changeFitsLetter } from '#application/aggregates/agreement/rules/change_fits_letter'
import { commitmentChange } from '#application/aggregates/agreement/rules/commitment_change'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { knownChange } from '#application/aggregates/agreement/rules/known_change'
import { marginChange } from '#application/aggregates/agreement/rules/margin_change'
import { maturityChange } from '#application/aggregates/agreement/rules/maturity_change'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.term_change'
const { actions } = suite.facilities.term_change

/** A change belongs to the agreement of its letter, and names a facility or a price. */
const terms = ({ proposed: { links }, scope: { view } }: Change<K>) => {
  const letter = view.one('facilities.amendment', links.amendment)
  return letter && { agreement: letter.links.agreement, names: [links.facility, links.pricing_term] }
}

export const termChange = {
  object: suite.facilities.term_change,
  read: proposed => TermChange.from(proposed),
  rules: [marginNotNegative, amountAboveZero<TermChange>(record => record.commitment)],
  across: [changeFitsLetter, inReview(terms), sameAgreement(terms), knownChange, marginChange, commitmentChange, maturityChange],
  commands: { add_term_change: new StateChange(actions.add_term_change) },
} satisfies ObjectBinding<K, TermChange>
