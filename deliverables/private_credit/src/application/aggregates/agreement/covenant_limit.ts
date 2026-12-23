/** A limit of a covenant, set by the agreement or changed by a letter while the agreement is in review. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { CovenantLimit } from '#domain/facilities'
import { thresholdPlaces } from '#domain/rules/threshold_places'
import { agreementTerms, type AgreementTerms } from '#application/aggregates/agreement/agreement_terms'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { limitFitsCovenant } from '#application/aggregates/agreement/rules/limit_fits_covenant'
import { noLimitLoop } from '#application/aggregates/agreement/rules/no_limit_loop'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.covenant_limit'
const { actions } = suite.facilities.covenant_limit

/** A limit belongs to the agreement of its covenant, and names its letter. */
const terms = ({ proposed: { links }, scope: { view } }: Change<K>) => {
  const covenant = view.one('facilities.covenant', links.covenant)
  return covenant && { agreement: covenant.links.agreement, names: [links.amendment] }
}

/** Adds a limit. One whose clause cites another covenant is kept, and opens a review. */
class AddCovenantLimit implements ActionCommand<K, 'add_covenant_limit'> {
  readonly action = actions.add_covenant_limit
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.terms.limit(view, proposed)
  }
}

export const covenantLimit = {
  object: suite.facilities.covenant_limit,
  read: proposed => CovenantLimit.from(proposed),
  rules: [thresholdPlaces],
  across: [limitFitsCovenant, inReview(terms), sameAgreement(terms), noLimitLoop],
  commands: { add_covenant_limit: new AddCovenantLimit(agreementTerms) },
} satisfies ObjectBinding<K, CovenantLimit>
