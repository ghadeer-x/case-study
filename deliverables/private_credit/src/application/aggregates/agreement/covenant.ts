/** A covenant of the agreement, added while the agreement is in review. @module */
import type { Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.covenant'
const { actions } = suite.facilities.covenant
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [links.facility] })

export const covenant = {
  object: suite.facilities.covenant,
  across: [inReview(terms), sameAgreement(terms)],
  commands: { add_covenant: new StateChange(actions.add_covenant) },
} satisfies ObjectBinding<K>
