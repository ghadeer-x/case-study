/** A lender's share of a facility, allocated once with every other lender's. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding, ObjectView } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { LenderCommitment } from '#domain/lender_commitments'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import { allocateCommitment } from '#policies/servicing/allocate_commitment'
import { allowsCommitments } from '#application/queries/credit_access'
import { commitmentLedgers, type CommitmentLedgers } from '#application/aggregates/lender_commitments/commitment_ledger'
import { oneSharePerLender } from '#application/aggregates/lender_commitments/rules/one_share_per_lender'

type K = 'lender_commitments.lender_commitment'
const { actions } = suite.lender_commitments.lender_commitment

/** Allocates a facility to its lenders: every share at once, whole, from one day. */
class AllocateCommitment implements ActionCommand<K, 'add_commitment'> {
  readonly action = actions.add_commitment
  readonly policy = allocateCommitment
  private readonly ledgers: CommitmentLedgers

  constructor(ledgers: CommitmentLedgers) {
    this.ledgers = ledgers
  }

  authorized(view: ObjectView): boolean {
    return allowsCommitments(view)
  }

  execute({ proposed, scope: { view }, pending }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.ledgers.allocate(view, proposed, pending)
  }
}

export const lenderCommitment = {
  object: suite.lender_commitments.lender_commitment,
  read: proposed => LenderCommitment.from(proposed),
  rules: [amountAboveZero<LenderCommitment>(record => record.commitment)],
  across: [oneSharePerLender],
  commands: { add_commitment: new AllocateCommitment(commitmentLedgers) },
} satisfies ObjectBinding<K, LenderCommitment>
