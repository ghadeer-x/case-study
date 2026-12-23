/**
 * A lender's commitment and a transfer of part of it, each a class that implements the record its Suite declares.
 * Their own rules and the ledger's are named in their bindings. (application/aggregates/facility_ledger)
 * @module
 */
import type { ObjectContract } from '@a27/ontology-sdk/rules'
import type { CalendarDay, CurrencyCode, Money, RecordId } from '@a27/ontology-sdk/values'
import { CheckedRecord, moneyOf, type CheckedInput } from '#domain/checked_record'

export class LenderCommitment extends CheckedRecord implements ObjectContract<'lender_commitments.lender_commitment'> {
  declare readonly id: RecordId<'lender_commitments.lender_commitment'>
  declare readonly amount: `${number}`
  declare readonly currency: CurrencyCode
  declare readonly effective_date: CalendarDay
  declare readonly commitment_facility: RecordId<'facilities.facility'> | null
  declare readonly commitment_lender: RecordId<'facilities.agreement_party'> | null
  readonly commitment: Money

  private constructor(record: CheckedInput, commitment: Money) {
    super(record)
    this.commitment = commitment
    Object.freeze(this)
  }

  static from(record: CheckedInput): LenderCommitment | undefined {
    const values = record.values as { amount?: unknown; currency?: unknown }
    const commitment = moneyOf(values.amount, values.currency)
    return commitment ? new LenderCommitment(record, commitment) : undefined
  }
}

export class CommitmentTransfer extends CheckedRecord implements ObjectContract<'lender_commitments.commitment_transfer'> {
  declare readonly id: RecordId<'lender_commitments.commitment_transfer'>
  declare readonly amount: `${number}`
  declare readonly currency: CurrencyCode
  declare readonly effective_date: CalendarDay
  declare readonly source_commitment: RecordId<'lender_commitments.lender_commitment'> | null
  declare readonly target_commitment: RecordId<'lender_commitments.lender_commitment'> | null
  readonly transferred: Money

  private constructor(record: CheckedInput, transferred: Money) {
    super(record)
    this.transferred = transferred
    Object.freeze(this)
  }

  static from(record: CheckedInput): CommitmentTransfer | undefined {
    const values = record.values as { amount?: unknown; currency?: unknown }
    const transferred = moneyOf(values.amount, values.currency)
    return transferred ? new CommitmentTransfer(record, transferred) : undefined
  }
}
