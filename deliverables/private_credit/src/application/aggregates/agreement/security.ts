/** A security given under the agreement, added while the agreement is in review. @module */
import type { Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.security'
const { actions } = suite.facilities.security
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [links.facility] })

export const security = {
  object: suite.facilities.security,
  across: [inReview(terms), sameAgreement(terms)],
  commands: { add_security: new StateChange(actions.add_security) },
} satisfies ObjectBinding<K>
