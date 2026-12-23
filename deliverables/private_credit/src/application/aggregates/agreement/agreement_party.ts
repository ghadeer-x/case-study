/** A party to the agreement: named, corrected or withdrawn while the agreement is in review. @module */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { agreementTerms, type AgreementTerms } from '#application/aggregates/agreement/agreement_terms'
import { inReview } from '#application/aggregates/agreement/rules/in_review'
import { oneRolePerParty } from '#application/aggregates/agreement/rules/one_role_per_party'
import { sameAgreement } from '#application/aggregates/agreement/rules/same_agreement'

type K = 'facilities.agreement_party'
const { actions } = suite.facilities.agreement_party
const terms = ({ proposed: { links } }: Change<K>) => ({ agreement: links.agreement, names: [] })

/** Names a party, never as the borrower and a lender of the same agreement at once. */
class NameParty implements ActionCommand<K, 'add_agreement_party'> {
  readonly action = actions.add_agreement_party
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  execute({ proposed, scope }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.terms.name(scope, proposed)
  }
}

/** Corrects a party while its agreement is in review, on the same terms as naming one. */
class CorrectParty implements ActionCommand<K, 'correct_agreement_party'> {
  readonly action = actions.correct_agreement_party
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  canExecute({ scope }: ActionQuery<K>): Result<void> {
    return this.terms.partiesOpen(scope)
  }

  execute({ proposed, scope }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.terms.name(scope, proposed)
  }
}

/** Withdraws a party while its agreement is in review. */
class WithdrawParty implements ActionCommand<K, 'withdraw_agreement_party'> {
  readonly action = actions.withdraw_agreement_party
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  canExecute({ scope }: ActionQuery<K>): Result<void> {
    return this.terms.partiesOpen(scope)
  }

  execute(): Result<ActionOutcome<K>> {
    return { ok: true, value: {} }
  }
}

export const agreementParty = {
  object: suite.facilities.agreement_party,
  across: [inReview(terms), sameAgreement(terms), oneRolePerParty],
  commands: {
    add_agreement_party: new NameParty(agreementTerms),
    correct_agreement_party: new CorrectParty(agreementTerms),
    withdraw_agreement_party: new WithdrawParty(agreementTerms),
  },
} satisfies ObjectBinding<K>
