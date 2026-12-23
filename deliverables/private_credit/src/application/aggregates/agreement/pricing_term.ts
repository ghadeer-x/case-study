/** A price of the agreement: a margin over a benchmark, added while the agreement is in review. @module */
import type { Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { PricingTerm } from '#domain/facilities'
import { marginNotNegative } from '#domain/rules/margin_not_negative'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.pricing_term'
const { actions } = suite.facilities.pricing_term
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [links.facility] })

export const pricingTerm = {
  object: suite.facilities.pricing_term,
  read: proposed => PricingTerm.from(proposed),
  rules: [marginNotNegative],
  across: [inReview(terms), sameAgreement(terms)],
  commands: { add_pricing_term: new StateChange(actions.add_pricing_term) },
} satisfies ObjectBinding<K, PricingTerm>
