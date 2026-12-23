/** A step of a price's margin, added while the price's agreement is in review. @module */
import type { Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { MarginStep } from '#domain/facilities'
import { marginNotNegative } from '#domain/rules/margin_not_negative'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.margin_step'
const { actions } = suite.facilities.margin_step

/** A step belongs to the agreement of its price. */
const terms = ({ proposed: { links }, scope: { view } }: Change<K>) => {
  const price = view.one('facilities.pricing_term', links.pricing_term)
  return price && { agreement: price.links.agreement, names: [price.links.facility] }
}

export const marginStep = {
  object: suite.facilities.margin_step,
  read: proposed => MarginStep.from(proposed),
  rules: [marginNotNegative],
  across: [inReview(terms), sameAgreement(terms)],
  commands: { add_margin_step: new StateChange(actions.add_margin_step) },
} satisfies ObjectBinding<K, MarginStep>
