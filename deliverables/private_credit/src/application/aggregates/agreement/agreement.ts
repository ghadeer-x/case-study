/** The agreement: added, reviewed, released when every term is confirmed, and reopened for review. @module */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { releaseAgreement } from '#policies/agreement_release'
import { agreementTerms, type AgreementTerms } from '#application/aggregates/agreement/agreement_terms'

type K = 'facilities.agreement'
const { actions } = suite.facilities.agreement

/** Releases the agreement once every term is confirmed and every review is closed. */
class ReleaseAgreement implements ActionCommand<K, 'mark_ready'> {
  readonly action = actions.mark_ready
  readonly policy = releaseAgreement
  readonly derives = true
  private readonly terms: AgreementTerms

  constructor(terms: AgreementTerms) {
    this.terms = terms
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    const outcome = this.terms.release(view, current)
    return outcome.ok ? { ok: true, value: undefined } : outcome
  }

  execute({ scope: { view, current } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.terms.release(view, current)
  }
}

export const agreement = {
  object: suite.facilities.agreement,
  commands: {
    add_agreement: new StateChange(actions.add_agreement),
    reopen_review: new StateChange(actions.reopen_review),
    mark_ready: new ReleaseAgreement(agreementTerms),
  },
} satisfies ObjectBinding<K>
