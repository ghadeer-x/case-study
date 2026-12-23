/** A question a person decides about a term, with the evidence it rests on. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { agreementTerms, type AgreementTerms } from '#application/aggregates/agreement/agreement_terms'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { reviewMatchesEvidence } from '#application/aggregates/agreement/rules/review_matches_evidence'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.review_item'
const { actions } = suite.facilities.review_item
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [links.facility, links.subject] })

/** Records the decision. A decided margin corrects its price, or its letter's change, in the same change. */
class ResolveReview implements ActionCommand<K, 'resolve_review'> {
  readonly action = actions.resolve_review
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  execute({ proposed, scope }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.terms.resolve(scope, proposed)
  }
}

export const reviewItem = {
  object: suite.facilities.review_item,
  attests: 'reviewer',
  across: [reviewMatchesEvidence, inReview(terms), sameAgreement(terms)],
  commands: {
    add_review_item: new StateChange(actions.add_review_item),
    resolve_review: new ResolveReview(agreementTerms),
  },
} satisfies ObjectBinding<K>
