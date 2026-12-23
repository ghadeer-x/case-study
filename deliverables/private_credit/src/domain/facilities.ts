/**
 * The facility and the terms around it, each a class that implements the record its Suite declares.
 * Their rules are named in their bindings. (domain/rules, application/aggregates)
 * - A covenant limit holds a ratio, or an amount when it names a currency.
 * @module
 */
import type { ObjectContract } from '@a27/ontology-sdk/rules'
import { Money, type CalendarDay, type CurrencyCode, type Percent, type RecordId } from '@a27/ontology-sdk/values'
import { CheckedRecord, moneyOf, type CheckedInput } from '#domain/checked_record'

type FacilityState = ObjectContract<'facilities.facility'>['state']

export class Facility extends CheckedRecord implements ObjectContract<'facilities.facility'> {
  declare readonly id: RecordId<'facilities.facility'>
  declare readonly state: FacilityState
  declare readonly facility_name: string
  declare readonly draw_structure: 'term' | 'revolving' | null
  declare readonly financing_form: 'murabaha' | null
  declare readonly purpose: 'capital_expenditure' | null
  declare readonly commitment_amount: `${number}`
  declare readonly currency: CurrencyCode
  declare readonly utilisation_date: CalendarDay | null
  declare readonly utilisation_definition: string | null
  declare readonly maturity_date: CalendarDay | null
  declare readonly maturity_definition: string | null
  declare readonly matured_on: CalendarDay | null
  declare readonly repayment_profile: string | null
  declare readonly repayment_schedule_reference: string | null
  declare readonly benchmark: string | null
  declare readonly agreement: RecordId<'facilities.agreement'> | null
  readonly commitment: Money

  private constructor(record: CheckedInput, state: string | null, commitment: Money) {
    super(record, state)
    this.commitment = commitment
    Object.freeze(this)
  }

  static from(record: CheckedInput, state: string | null): Facility | undefined {
    const values = record.values as { commitment_amount?: unknown; currency?: unknown }
    const commitment = moneyOf(values.commitment_amount, values.currency)
    return commitment ? new Facility(record, state, commitment) : undefined
  }
}

export class PricingTerm extends CheckedRecord implements ObjectContract<'facilities.pricing_term'> {
  declare readonly id: RecordId<'facilities.pricing_term'>
  declare readonly rate_type: 'interest' | 'profit_rate'
  declare readonly benchmark: string | null
  declare readonly margin_bps: `${number}`
  declare readonly agreement: RecordId<'facilities.agreement'> | null
  declare readonly facility: RecordId<'facilities.facility'> | null

  private constructor(record: CheckedInput) {
    super(record)
    Object.freeze(this)
  }

  static from(record: CheckedInput): PricingTerm {
    return new PricingTerm(record)
  }
}

export class MarginStep extends CheckedRecord implements ObjectContract<'facilities.margin_step'> {
  declare readonly id: RecordId<'facilities.margin_step'>
  declare readonly margin_bps: `${number}`
  declare readonly condition: string
  declare readonly pricing_term: RecordId<'facilities.pricing_term'> | null

  private constructor(record: CheckedInput) {
    super(record)
    Object.freeze(this)
  }

  static from(record: CheckedInput): MarginStep {
    return new MarginStep(record)
  }
}

export class CovenantLimit extends CheckedRecord implements ObjectContract<'facilities.covenant_limit'> {
  declare readonly id: RecordId<'facilities.covenant_limit'>
  declare readonly threshold: `${number}`
  declare readonly currency: CurrencyCode | null
  declare readonly effective_date: CalendarDay
  declare readonly end_date: CalendarDay | null
  declare readonly test_dates: CalendarDay[]
  declare readonly clause: string | null
  declare readonly covenant: RecordId<'facilities.covenant'> | null
  declare readonly amendment: RecordId<'facilities.amendment'> | null
  declare readonly overrides: RecordId<'facilities.covenant_limit'> | null

  private constructor(record: CheckedInput) {
    super(record)
    Object.freeze(this)
  }

  static from(record: CheckedInput): CovenantLimit {
    return new CovenantLimit(record)
  }

  /** The limit as an amount, when it names a currency. A ratio has none. */
  get amount(): Money | undefined {
    return this.currency == null ? undefined : Money.of(this.threshold, this.currency)
  }
}

export class TermChange extends CheckedRecord implements ObjectContract<'facilities.term_change'> {
  declare readonly id: RecordId<'facilities.term_change'>
  declare readonly changed_term: 'margin' | 'commitment' | 'maturity'
  declare readonly margin_bps: `${number}` | null
  declare readonly commitment_amount: `${number}` | null
  declare readonly currency: CurrencyCode | null
  declare readonly maturity_date: CalendarDay | null
  declare readonly effective_date: CalendarDay | null
  declare readonly end_date: CalendarDay | null
  declare readonly clause: string | null
  declare readonly amendment: RecordId<'facilities.amendment'> | null
  declare readonly pricing_term: RecordId<'facilities.pricing_term'> | null
  declare readonly facility: RecordId<'facilities.facility'> | null
  readonly commitment: Money | null

  private constructor(record: CheckedInput) {
    super(record)
    this.commitment = moneyOf(this.commitment_amount, this.currency)
    Object.freeze(this)
  }

  static from(record: CheckedInput): TermChange {
    return new TermChange(record)
  }
}

export class TermEvidence extends CheckedRecord implements ObjectContract<'facilities.term_evidence'> {
  declare readonly id: RecordId<'facilities.term_evidence'>
  declare readonly field: string
  declare readonly value: string
  declare readonly confidence: Percent
  declare readonly document_revision: string
  declare readonly page: number
  declare readonly start_offset: number
  declare readonly end_offset: number
  declare readonly quote: string
  declare readonly derived: boolean | null
  declare readonly agreement: RecordId<'facilities.agreement'> | null
  declare readonly amendment: RecordId<'facilities.amendment'> | null
  declare readonly subject: RecordId<'agreement_term'> | null
  declare readonly evidence_source: RecordId<'source_material.material'> | null

  private constructor(record: CheckedInput) {
    super(record)
    Object.freeze(this)
  }

  static from(record: CheckedInput): TermEvidence {
    return new TermEvidence(record)
  }
}
