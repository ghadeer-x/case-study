/** A letter that changes the agreement, added while the agreement is in review. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { agreementTerms, type AgreementTerms } from '#application/aggregates/agreement/agreement_terms'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.amendment'
const { actions } = suite.facilities.amendment
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [] })

/** Adds a letter. One dated before its agreement is kept, and opens a review. */
class AddAmendment implements ActionCommand<K, 'add_amendment'> {
  readonly action = actions.add_amendment
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.terms.letter(view, proposed)
  }
}

export const amendment = {
  object: suite.facilities.amendment,
  across: [inReview(terms), sameAgreement(terms)],
  commands: { add_amendment: new AddAmendment(agreementTerms) },
} satisfies ObjectBinding<K>
