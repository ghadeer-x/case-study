/** A transfer of part of one lender's share to another, in the same facility. @module */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, ObjectBinding, ObjectView } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { CommitmentTransfer } from '#domain/lender_commitments'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import { transferCommitment } from '#policies/servicing/transfer_commitment'
import { allowsCommitments } from '#application/queries/credit_access'
import { commitmentLedgers, type CommitmentLedgers } from '#application/aggregates/lender_commitments/commitment_ledger'

type K = 'lender_commitments.commitment_transfer'
const { actions } = suite.lender_commitments.commitment_transfer

/** Moves part of a share, covered on its day, leaving every later transfer funded. */
class TransferCommitment implements ActionCommand<K, 'transfer_commitment'> {
  readonly action = actions.transfer_commitment
  readonly policy = transferCommitment
  private readonly ledgers: CommitmentLedgers

  constructor(ledgers: CommitmentLedgers) {
    this.ledgers = ledgers
  }

  authorized(view: ObjectView): boolean {
    return allowsCommitments(view)
  }

  canExecute({ scope: { view } }: ActionQuery<K>): Result<void> {
    return this.ledgers.transfers(view)
  }

  execute({ proposed, scope }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const rules = scope.rulesEnabled && scope.assignedRule
      ? {
          enabled: true,
          canRead: !!scope.canReadRules,
          resolver: { resolve: (facilityId: string, on: string) => scope.assignedRule!(facilityId, on) },
        }
      : undefined
    return this.ledgers.transfer(scope.view, proposed, rules)
  }
}

export const commitmentTransfer = {
  object: suite.lender_commitments.commitment_transfer,
  read: proposed => CommitmentTransfer.from(proposed),
  rules: [amountAboveZero<CommitmentTransfer>(record => record.transferred)],
  commands: { transfer_commitment: new TransferCommitment(commitmentLedgers) },
} satisfies ObjectBinding<K, CommitmentTransfer>
