/**
 * Financing contract, asset transaction, obligation, receipt, and allocation domain classes
 * implementing the `financing_servicing` Suite contracts.
 * Rules:
 * - Every monetary field uses exact `Money` in one currency; sums never round by accident.
 * - Direct execution moves `requested -> approved -> funded -> repaid` (with asset transaction only after approval).
 * - External ingestion enters directly at `funded` with mandatory provenance (`origin_mode=ingested`, `external_ref`, `source_system`).
 * - A Murabaha contract closes (`repaid`) only when full `sale_price` (`purchase_cost + agreed_profit`) is settled.
 * @module
 */
import type { ObjectContract } from '@a27/ontology-sdk/rules'
import { Money, validDay, type CalendarDay, type CurrencyCode, type RecordId, type Timestamp } from '@a27/ontology-sdk/values'
import { servicingPosition, type Facility } from '#domain/calculations'

type Text = string | null | undefined
export type FinancingContractState = ObjectContract<'financing_servicing.financing_contract'>['state']
export type ObligationState = ObjectContract<'financing_servicing.obligation'>['state']
export type ReceiptState = ObjectContract<'financing_servicing.receipt'>['state']

/** A facility's complete servicing ledger without beneficiary identity. */
export type Ledger = Omit<Facility, 'borrower'>
type ContractRow = Ledger['contracts'][number]

const finalContractState = (state: string | undefined) => state === 'funded' || state === 'repaid'

type OptionalContractFields = Pick<
  ObjectContract<'financing_servicing.financing_contract'>,
  'financing_form' | 'origin_mode' | 'agreed_profit' | 'sale_price' | 'administrative_fees' |
  'maturity_date' | 'requested_by' | 'approval_revision' | 'pricing_override_reason' |
  'external_ref' | 'source_system'
>

export class FinancingContract implements ObjectContract<'financing_servicing.financing_contract'> {
  readonly id: RecordId<'financing_servicing.financing_contract'>
  readonly state: FinancingContractState
  readonly title: string
  readonly financing_form: 'murabaha' | null
  readonly origin_mode: 'direct' | 'ingested' | null
  readonly purchase_cost_money: Money
  readonly purchase_cost: `${number}`
  readonly currency: CurrencyCode
  readonly agreed_profit: `${number}` | null
  readonly sale_price: `${number}` | null
  readonly administrative_fees: `${number}` | null
  readonly value_date: CalendarDay
  readonly maturity_date: CalendarDay | null
  readonly requested_by: string | null
  readonly approval_revision: string | null
  readonly pricing_override_reason: string | null
  readonly external_ref: string | null
  readonly source_system: string | null
  readonly contract_facility: RecordId<'facilities.facility'>

  private constructor(
    fields: Pick<FinancingContract, 'id' | 'state' | 'title' | 'purchase_cost_money' | 'value_date' | 'contract_facility'>,
    extra: Partial<OptionalContractFields>,
  ) {
    this.id = fields.id
    this.state = fields.state
    this.title = fields.title
    this.purchase_cost_money = fields.purchase_cost_money
    this.purchase_cost = fields.purchase_cost_money.amount
    this.currency = fields.purchase_cost_money.currency
    this.value_date = fields.value_date
    this.contract_facility = fields.contract_facility
    this.financing_form = extra.financing_form ?? null
    this.origin_mode = extra.origin_mode ?? null
    this.agreed_profit = extra.agreed_profit ?? null
    this.sale_price = extra.sale_price ?? null
    this.administrative_fees = extra.administrative_fees ?? null
    this.maturity_date = extra.maturity_date ?? null
    this.requested_by = extra.requested_by ?? null
    this.approval_revision = extra.approval_revision ?? null
    this.pricing_override_reason = extra.pricing_override_reason ?? null
    this.external_ref = extra.external_ref ?? null
    this.source_system = extra.source_system ?? null
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text
    state?: FinancingContractState | null
    title?: Text
    purchase_cost?: Text
    currency?: Text
    value_date?: Text
    contract_facility?: Text
  }> & Partial<OptionalContractFields>): FinancingContract | undefined {
    const cost = Money.of(fields.purchase_cost, fields.currency)
    const { state, title, value_date, contract_facility } = fields
    if (!cost || !state || !title || !value_date || !contract_facility) return
    if (fields.agreed_profit != null) {
      const profit = Money.of(fields.agreed_profit, cost.currency)
      if (!profit || profit.isNegative()) return
    }
    if (fields.sale_price != null) {
      const sale = Money.of(fields.sale_price, cost.currency)
      if (!sale || !sale.isPositive()) return
    }
    if (fields.administrative_fees != null) {
      const fees = Money.of(fields.administrative_fees, cost.currency)
      if (!fees || fees.isNegative()) return
    }
    return new FinancingContract(
      { id: fields.id ?? '', state, title, purchase_cost_money: cost, value_date, contract_facility },
      fields,
    )
  }

  get profitMoney(): Money {
    return this.agreed_profit ? Money.of(this.agreed_profit, this.currency)! : Money.zero(this.currency)
  }

  get expectedSalePrice(): Money {
    return this.purchase_cost_money.plus(this.profitMoney)
  }

  get final(): boolean {
    return finalContractState(this.state)
  }

  /** The ledger row on record names the same facility, purchase cost, agreed profit, and value date. */
  keepsTermsOf(row: ContractRow): boolean {
    const cost = Money.of(row.purchase_cost, row.currency)
    const rowProfit = row.agreed_profit ? Money.of(row.agreed_profit, row.currency) : Money.zero(this.currency)
    return row.contract_facility === this.contract_facility &&
      !!cost?.equals(this.purchase_cost_money) &&
      !!rowProfit?.equals(this.profitMoney) &&
      row.value_date === this.value_date
  }

  /** Whether this version of the financing contract may take its place in the facility ledger. */
  fits(line: Ledger): boolean {
    const current = this.id ? line.contracts.find(row => row.id === this.id) : undefined
    if (finalContractState(current?.state)) return false
    if (!this.id) {
      const isDirect = this.state === 'requested' && this.origin_mode !== 'ingested'
      const isIngested = this.state === 'funded' && this.origin_mode === 'ingested'
      if (!isDirect && !isIngested) return false
    } else if (!current || !this.keepsTermsOf(current)) {
      return false
    }
    if (this.state === 'approved' && current?.state !== 'requested') return false
    if (this.state === 'funded' && this.origin_mode !== 'ingested' && current?.state !== 'approved') return false
    const proposed: ContractRow = {
      id: current?.id ?? 'proposed',
      contract_facility: this.contract_facility,
      state: this.state,
      purchase_cost: this.purchase_cost,
      agreed_profit: this.agreed_profit,
      sale_price: this.sale_price ?? this.expectedSalePrice.amount,
      currency: this.currency,
      value_date: this.value_date,
      maturity_date: this.maturity_date,
      origin_mode: this.origin_mode,
    }
    const contracts = current
      ? line.contracts.map(row => row === current ? proposed : row)
      : [...line.contracts, proposed]
    return servicingPosition({ ...line, contracts }, this.value_date).ok
  }
}

export class AssetTransaction implements ObjectContract<'financing_servicing.asset_transaction'> {
  readonly id: RecordId<'financing_servicing.asset_transaction'>
  readonly asset_description: string
  readonly purchase_ref: string
  readonly possession_ref: string
  readonly sale_ref: string
  readonly purchased_at: Timestamp
  readonly possessed_at: Timestamp
  readonly sold_at: Timestamp
  readonly external_ref: string | null
  readonly financing_contract: RecordId<'financing_servicing.financing_contract'>
  readonly supplier: RecordId<'directory.organization'> | null
  readonly facilitator: RecordId<'directory.organization'> | null
  readonly purchase_agent: RecordId<'directory.organization'> | null

  private constructor(fields: Omit<AssetTransaction, 'hasValidSequence'>) {
    this.id = fields.id
    this.asset_description = fields.asset_description
    this.purchase_ref = fields.purchase_ref
    this.possession_ref = fields.possession_ref
    this.sale_ref = fields.sale_ref
    this.purchased_at = fields.purchased_at
    this.possessed_at = fields.possessed_at
    this.sold_at = fields.sold_at
    this.external_ref = fields.external_ref
    this.financing_contract = fields.financing_contract
    this.supplier = fields.supplier
    this.facilitator = fields.facilitator
    this.purchase_agent = fields.purchase_agent
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text
    asset_description?: Text
    purchase_ref?: Text
    possession_ref?: Text
    sale_ref?: Text
    purchased_at?: Text
    possessed_at?: Text
    sold_at?: Text
    external_ref?: Text
    financing_contract?: Text
    supplier?: Text
    facilitator?: Text
    purchase_agent?: Text
  }>): AssetTransaction | undefined {
    const { asset_description, purchase_ref, possession_ref, sale_ref, purchased_at, possessed_at, sold_at, financing_contract } = fields
    if (!asset_description?.trim() || !purchase_ref?.trim() || !possession_ref?.trim() || !sale_ref?.trim() ||
        !purchased_at || !possessed_at || !sold_at || !financing_contract) return
    return new AssetTransaction({
      id: fields.id ?? '',
      asset_description,
      purchase_ref,
      possession_ref,
      sale_ref,
      purchased_at,
      possessed_at,
      sold_at,
      external_ref: fields.external_ref ?? null,
      financing_contract,
      supplier: fields.supplier ?? null,
      facilitator: fields.facilitator ?? null,
      purchase_agent: fields.purchase_agent ?? null,
    })
  }

  /** Chronological sequence: purchased_at <= possessed_at < sold_at, with 3 distinct non-empty references. */
  hasValidSequence(valueDate?: string): boolean {
    const refs = [this.purchase_ref, this.possession_ref, this.sale_ref].map(r => r.trim().toUpperCase())
    if (new Set(refs).size !== 3) return false
    const purchase = Date.parse(this.purchased_at)
    const possession = Date.parse(this.possessed_at)
    const sale = Date.parse(this.sold_at)
    if (Number.isNaN(purchase) || Number.isNaN(possession) || Number.isNaN(sale)) return false
    if (!(purchase <= possession && possession < sale)) return false
    if (valueDate && validDay(valueDate)) {
      return sale < Date.parse(valueDate + 'T00:00:00Z') + 86_400_000
    }
    return true
  }
}

export class Obligation implements ObjectContract<'financing_servicing.obligation'> {
  readonly id: RecordId<'financing_servicing.obligation'>
  readonly state: ObligationState
  readonly sequence: number
  readonly due_date: CalendarDay
  readonly cost_due: Money
  readonly purchase_cost_due: `${number}`
  readonly currency: CurrencyCode
  readonly profit_due: `${number}`
  readonly fee_due: `${number}` | null
  readonly total_due: `${number}`
  readonly external_ref: string | null
  readonly financing_contract: RecordId<'financing_servicing.financing_contract'>

  private constructor(
    fields: Pick<Obligation, 'id' | 'state' | 'sequence' | 'due_date' | 'cost_due' | 'profit_due' | 'fee_due' | 'total_due' | 'external_ref' | 'financing_contract'>,
  ) {
    this.id = fields.id
    this.state = fields.state
    this.sequence = fields.sequence
    this.due_date = fields.due_date
    this.cost_due = fields.cost_due
    this.purchase_cost_due = fields.cost_due.amount
    this.currency = fields.cost_due.currency
    this.profit_due = fields.profit_due
    this.fee_due = fields.fee_due
    this.total_due = fields.total_due
    this.external_ref = fields.external_ref
    this.financing_contract = fields.financing_contract
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text
    state?: ObligationState | null
    sequence?: number | null
    due_date?: Text
    currency?: Text
    purchase_cost_due?: Text
    profit_due?: Text
    fee_due?: Text
    total_due?: Text
    external_ref?: Text
    financing_contract?: Text
  }>): Obligation | undefined {
    const costDue = Money.of(fields.purchase_cost_due, fields.currency)
    const profitDue = Money.of(fields.profit_due, fields.currency)
    if (!costDue || !profitDue || costDue.isNegative() || profitDue.isNegative()) return
    const feeDue = fields.fee_due != null ? Money.of(fields.fee_due, costDue.currency) : Money.zero(costDue.currency)
    if (!feeDue || feeDue.isNegative()) return
    const computedTotal = costDue.plus(profitDue).plus(feeDue)
    if (!computedTotal.isPositive()) return
    if (fields.total_due != null) {
      const declared = Money.of(fields.total_due, costDue.currency)
      if (!declared || !declared.equals(computedTotal)) return
    }
    const { state, sequence, due_date, financing_contract } = fields
    if (!state || typeof sequence !== 'number' || !Number.isInteger(sequence) || sequence < 1 || !due_date || !financing_contract) return
    return new Obligation({
      id: fields.id ?? '',
      state,
      sequence,
      due_date,
      cost_due: costDue,
      profit_due: profitDue.amount,
      fee_due: fields.fee_due != null ? feeDue.amount : null,
      total_due: computedTotal.amount,
      external_ref: fields.external_ref ?? null,
      financing_contract,
    })
  }
}

export class Receipt implements ObjectContract<'financing_servicing.receipt'> {
  readonly id: RecordId<'financing_servicing.receipt'>
  readonly state: ReceiptState
  readonly receipt_amount: Money
  readonly amount: `${number}`
  readonly currency: CurrencyCode
  readonly value_date: CalendarDay
  readonly external_ref: string | null
  readonly source_system: string | null
  readonly reversal_reason: string | null
  readonly financing_contract: RecordId<'financing_servicing.financing_contract'>
  readonly reverses: RecordId<'financing_servicing.receipt'> | null

  private constructor(
    fields: Pick<Receipt, 'id' | 'state' | 'receipt_amount' | 'value_date' | 'external_ref' | 'source_system' | 'reversal_reason' | 'financing_contract' | 'reverses'>,
  ) {
    this.id = fields.id
    this.state = fields.state
    this.receipt_amount = fields.receipt_amount
    this.amount = fields.receipt_amount.amount
    this.currency = fields.receipt_amount.currency
    this.value_date = fields.value_date
    this.external_ref = fields.external_ref
    this.source_system = fields.source_system
    this.reversal_reason = fields.reversal_reason
    this.financing_contract = fields.financing_contract
    this.reverses = fields.reverses
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text
    state?: ReceiptState | null
    amount?: Text
    currency?: Text
    value_date?: Text
    external_ref?: Text
    source_system?: Text
    reversal_reason?: Text
    financing_contract?: Text
    reverses?: Text
  }>): Receipt | undefined {
    const receiptAmount = Money.of(fields.amount, fields.currency)
    const { state, value_date, financing_contract } = fields
    if (!receiptAmount || !state || !value_date || !financing_contract) return
    return new Receipt({
      id: fields.id ?? '',
      state,
      receipt_amount: receiptAmount,
      value_date,
      external_ref: fields.external_ref ?? null,
      source_system: fields.source_system ?? null,
      reversal_reason: fields.reversal_reason ?? null,
      financing_contract,
      reverses: fields.reverses ?? null,
    })
  }

  /** A settlement names the same financing contract, amount, and value date as the receipt on record. */
  confirms(recorded: Receipt): boolean {
    return recorded.financing_contract === this.financing_contract &&
      recorded.receipt_amount.equals(this.receipt_amount) &&
      recorded.value_date === this.value_date
  }
}

export class AllocationRecord implements ObjectContract<'financing_servicing.allocation'> {
  readonly id: RecordId<'financing_servicing.allocation'>
  readonly currency: CurrencyCode
  readonly purchase_cost_amount: `${number}`
  readonly profit_amount: `${number}`
  readonly fee_amount: `${number}` | null
  readonly allocation_policy_version: string
  readonly receipt: RecordId<'financing_servicing.receipt'>
  readonly obligation: RecordId<'financing_servicing.obligation'>
  readonly total: Money

  private constructor(
    fields: Pick<AllocationRecord, 'id' | 'currency' | 'purchase_cost_amount' | 'profit_amount' | 'fee_amount' | 'allocation_policy_version' | 'receipt' | 'obligation' | 'total'>,
  ) {
    this.id = fields.id
    this.currency = fields.currency
    this.purchase_cost_amount = fields.purchase_cost_amount
    this.profit_amount = fields.profit_amount
    this.fee_amount = fields.fee_amount
    this.allocation_policy_version = fields.allocation_policy_version
    this.receipt = fields.receipt
    this.obligation = fields.obligation
    this.total = fields.total
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text
    currency?: Text
    purchase_cost_amount?: Text
    profit_amount?: Text
    fee_amount?: Text
    allocation_policy_version?: Text
    receipt?: Text
    obligation?: Text
  }>): AllocationRecord | undefined {
    const cost = Money.of(fields.purchase_cost_amount, fields.currency)
    const profit = Money.of(fields.profit_amount, fields.currency)
    if (!cost || !profit || cost.isNegative() || profit.isNegative()) return
    const fee = fields.fee_amount != null ? Money.of(fields.fee_amount, cost.currency) : Money.zero(cost.currency)
    if (!fee || fee.isNegative()) return
    const total = cost.plus(profit).plus(fee)
    if (!total.isPositive()) return
    const { allocation_policy_version, receipt, obligation } = fields
    if (!allocation_policy_version?.trim() || !receipt || !obligation) return
    return new AllocationRecord({
      id: fields.id ?? '',
      currency: cost.currency,
      purchase_cost_amount: cost.amount,
      profit_amount: profit.amount,
      fee_amount: fields.fee_amount != null ? fee.amount : null,
      allocation_policy_version,
      receipt,
      obligation,
      total,
    })
  }
}

/**
 * Reconcile Murabaha `agreed_profit` against a facility's active `pricing_term`.
 * - Rejects `rate_type === 'interest'` on a Murabaha financing contract.
 * - For a fixed `profit_rate` term (no floating benchmark) with explicit `maturity_date`, compares `agreed_profit`
 *   to `purchase_cost * (margin_bps / 10000) * (days / 365)` (half-even exact Money).
 * - For a floating `profit_rate` term (benchmark + margin), verifies `agreed_profit` is at least the margin floor
 *   implied by `margin_bps` unless an explicit `pricing_override_reason` is documented.
 */
export function reconcileAgreedProfit(input: Readonly<{
  purchase_cost: Money
  agreed_profit: Money
  value_date: string
  maturity_date?: string | null
  pricing?: Readonly<{ rate_type: string; benchmark?: string | null; margin_bps: string }> | null
  pricing_override_reason?: string | null
}>): Readonly<{ ok: true; expected?: Money } | { ok: false; code: 'interest_on_murabaha' | 'profit_pricing_mismatch'; expected?: Money }> {
  const { purchase_cost, agreed_profit, value_date, maturity_date, pricing, pricing_override_reason } = input
  if (!pricing) return { ok: true }
  if (pricing.rate_type !== 'profit_rate') return { ok: false, code: 'interest_on_murabaha' }
  if (!maturity_date || !validDay(value_date) || !validDay(maturity_date) || maturity_date <= value_date) {
    return { ok: true }
  }
  const marginBps = Number(pricing.margin_bps)
  if (!Number.isFinite(marginBps) || marginBps < 0) return { ok: true }
  const days = Math.round((Date.parse(maturity_date + 'T00:00:00Z') - Date.parse(value_date + 'T00:00:00Z')) / 86_400_000)
  // Compute purchase_cost * (margin_bps / 10000) * (days / 365) using exact integer arithmetic (half-even).
  const bpsScaled = BigInt(Math.round(marginBps * 100)) // 2 decimal places of bps precision
  const numerator = purchase_cost.minor * bpsScaled * BigInt(days)
  const denominator = 1_000_000n * 365n
  const q = numerator / denominator
  const r2 = (numerator % denominator) * 2n
  const minor = r2 > denominator || (r2 === denominator && q % 2n === 1n) ? q + 1n : q
  const expected = Money.ofMinor(minor, purchase_cost.currency)

  if (pricing_override_reason?.trim()) return { ok: true, expected }

  if (!pricing.benchmark?.trim()) {
    // Fixed profit rate: allow 1 minor unit rounding difference across day-count conventions (360 vs 365).
    const denom360 = 1_000_000n * 360n
    const q360 = numerator / denom360
    const r360 = (numerator % denom360) * 2n
    const minor360 = r360 > denom360 || (r360 === denom360 && q360 % 2n === 1n) ? q360 + 1n : q360
    const diff365 = agreed_profit.minor >= minor ? agreed_profit.minor - minor : minor - agreed_profit.minor
    const diff360 = agreed_profit.minor >= minor360 ? agreed_profit.minor - minor360 : minor360 - agreed_profit.minor
    if (diff365 <= 1n || diff360 <= 1n) return { ok: true, expected }
    return { ok: false, code: 'profit_pricing_mismatch', expected }
  }

  // Floating benchmark + margin: agreed profit must at least cover the margin floor (unless overridden).
  if (agreed_profit.minor < minor) return { ok: false, code: 'profit_pricing_mismatch', expected }
  return { ok: true, expected }
}
