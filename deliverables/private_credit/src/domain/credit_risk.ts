/**
 * Obligor groups, group memberships, borrower/group limits, and exposure checks.
 * Each class implements the record its Suite declares; their rules are named in their bindings.
 * @module
 */
import type { ObjectContract } from '@a27/ontology-sdk/rules'
import { type CalendarDay, type CurrencyCode, type Money, type RecordId } from '@a27/ontology-sdk/values'
import { CheckedRecord, moneyOf, type CheckedInput } from '#domain/checked_record'

export class ObligorGroup extends CheckedRecord implements ObjectContract<'credit_risk.obligor_group'> {
  declare readonly id: RecordId<'credit_risk.obligor_group'>
  declare readonly group_name: string
  declare readonly external_ref: string | null

  private constructor(record: CheckedInput) {
    super(record)
    Object.freeze(this)
  }

  static from(record: CheckedInput): ObligorGroup | undefined {
    const values = record.values as { group_name?: unknown }
    if (typeof values.group_name !== 'string' || !values.group_name.trim()) return undefined
    return new ObligorGroup(record)
  }
}

export class ObligorGroupMember extends CheckedRecord implements ObjectContract<'credit_risk.obligor_group_member'> {
  declare readonly id: RecordId<'credit_risk.obligor_group_member'>
  declare readonly state: ObjectContract<'credit_risk.obligor_group_member'>['state']
  declare readonly relationship_kind: ObjectContract<'credit_risk.obligor_group_member'>['relationship_kind']
  declare readonly obligor_group: RecordId<'credit_risk.obligor_group'>
  declare readonly organization: RecordId<'party'>

  private constructor(record: CheckedInput, state?: string | null) {
    super(record, state)
    Object.freeze(this)
  }

  static from(record: CheckedInput, state?: string | null): ObligorGroupMember | undefined {
    const links = record.links as { obligor_group?: unknown; organization?: unknown }
    if (typeof links.obligor_group !== 'string' || typeof links.organization !== 'string') return undefined
    return new ObligorGroupMember(record, state ?? 'active')
  }
}

export class BorrowerLimit extends CheckedRecord implements ObjectContract<'credit_risk.borrower_limit'> {
  declare readonly id: RecordId<'credit_risk.borrower_limit'>
  declare readonly currency: CurrencyCode
  declare readonly limit_amount: `${number}`
  declare readonly effective_date: CalendarDay
  declare readonly end_date: CalendarDay | null
  declare readonly borrower: RecordId<'party'> | null
  declare readonly obligor_group: RecordId<'credit_risk.obligor_group'> | null
  readonly limit: Money

  private constructor(record: CheckedInput, limit: Money) {
    super(record)
    this.limit = limit
    Object.freeze(this)
  }

  /** A limit targets either one borrower organization OR one connected obligor group, never both or neither. */
  hasSingleTarget(): boolean {
    return Boolean(this.borrower) !== Boolean(this.obligor_group)
  }

  static from(record: CheckedInput): BorrowerLimit | undefined {
    const values = record.values as { limit_amount?: unknown; currency?: unknown }
    const limit = moneyOf(values.limit_amount, values.currency)
    return limit ? new BorrowerLimit(record, limit) : undefined
  }
}

export class ExposureCheck extends CheckedRecord implements ObjectContract<'credit_risk.exposure_check'> {
  declare readonly id: RecordId<'credit_risk.exposure_check'>
  declare readonly as_of: CalendarDay
  declare readonly outstanding_amount: `${number}`
  declare readonly headroom: `${number}`
  declare readonly outcome: 'within_limit' | 'over_limit'
  declare readonly borrower_limit: RecordId<'credit_risk.borrower_limit'> | null
  declare readonly assessed_facilities: RecordId<'facilities.facility'>[]

  private constructor(record: CheckedInput) {
    super(record)
    Object.freeze(this)
  }

  static from(record: CheckedInput): ExposureCheck {
    return new ExposureCheck(record)
  }

  /** Code calculates the outstanding amount, so a negative one is a fault, not something a person can fix. */
}
