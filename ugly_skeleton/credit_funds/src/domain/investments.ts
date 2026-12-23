/**
 * Fund, portfolio, portfolio acquisition, investment position, position right, and dated position valuation domain classes.
 * Separates what a fund owns from what a beneficiary legally owes under a financing contract.
 * @module
 */
import type { ObjectContract } from '@a27/ontology-sdk/rules'
import { isCurrencyCode, Money, validDay, type CalendarDay, type CurrencyCode, type RecordId } from '@a27/ontology-sdk/values'

type Text = string | null | undefined

/** Parse a percentage decimal string (up to 6 decimal places) into millionths of a percent (`100% === 100_000_000n`). */
export function parseSharePct(value: string | null | undefined): bigint | undefined {
  if (typeof value !== 'string') return
  const m = /^(0|[1-9]\d{0,2})(?:\.(\d{1,6}))?$/.exec(value.trim())
  if (!m) return
  const [, whole, frac = ''] = m
  return BigInt(whole) * 1_000_000n + BigInt(frac.padEnd(6, '0'))
}

export const ONE_HUNDRED_PCT = 100_000_000n

/** Two date intervals `[startA, endA]` and `[startB, endB]` overlap (open end means perpetual). */
export function rangesOverlap(
  startA: string,
  endA: string | null | undefined,
  startB: string,
  endB: string | null | undefined,
): boolean {
  if (endA && endA < startB) return false
  if (endB && endB < startA) return false
  return true
}

/**
 * Verify that across all active `position_right` records for the same `financing_contract`,
 * total ownership share on any overlapping date does not exceed `100%`.
 */
export function totalOwnershipWithin100Pct(
  rights: readonly Readonly<{ ownership_share_pct: string; effective_date: string; end_date?: string | null }>[],
): boolean {
  const parsed = rights.map(r => ({
    pct: parseSharePct(r.ownership_share_pct),
    start: r.effective_date,
    end: r.end_date ?? null,
  }))
  if (parsed.some(r => !r.pct || r.pct <= 0n || r.pct > ONE_HUNDRED_PCT || !validDay(r.start) || (r.end && (!validDay(r.end) || r.end < r.start)))) {
    return false
  }
  for (const probe of parsed) {
    let sum = 0n
    for (const item of parsed) {
      if (item.start <= probe.start && (!item.end || item.end >= probe.start)) {
        sum += item.pct!
      }
    }
    if (sum > ONE_HUNDRED_PCT) return false
  }
  return true
}

export class Fund implements ObjectContract<'investments.fund'> {
  readonly id: RecordId<'investments.fund'>
  readonly state: ObjectContract<'investments.fund'>['state']
  readonly fund_name: string
  readonly regulatory_size: Money
  readonly regulatory_fund_size: `${number}`
  readonly currency: CurrencyCode
  readonly fund_start_date: CalendarDay
  readonly fund_end_date: CalendarDay
  readonly shariah_governance_ref: string | null
  readonly external_ref: string | null

  private constructor(fields: Omit<Fund, 'regulatory_fund_size' | 'currency'>) {
    this.id = fields.id
    this.state = fields.state
    this.fund_name = fields.fund_name
    this.regulatory_size = fields.regulatory_size
    this.regulatory_fund_size = fields.regulatory_size.amount
    this.currency = fields.regulatory_size.currency
    this.fund_start_date = fields.fund_start_date
    this.fund_end_date = fields.fund_end_date
    this.shariah_governance_ref = fields.shariah_governance_ref
    this.external_ref = fields.external_ref
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; state?: Fund['state'] | null; fund_name?: Text; regulatory_fund_size?: Text; currency?: Text
    fund_start_date?: Text; fund_end_date?: Text; shariah_governance_ref?: Text; external_ref?: Text
  }>): Fund | undefined {
    const size = Money.of(fields.regulatory_fund_size, fields.currency)
    const { state, fund_name, fund_start_date, fund_end_date } = fields
    if (!size?.isPositive() || !state || !fund_name?.trim() || !fund_start_date || !fund_end_date) return
    if (!validDay(fund_start_date) || !validDay(fund_end_date) || fund_end_date <= fund_start_date) return
    return new Fund({
      id: fields.id ?? '',
      state,
      fund_name,
      regulatory_size: size,
      fund_start_date,
      fund_end_date,
      shariah_governance_ref: fields.shariah_governance_ref ?? null,
      external_ref: fields.external_ref ?? null,
    })
  }
}

export class Portfolio implements ObjectContract<'investments.portfolio'> {
  readonly id: RecordId<'investments.portfolio'>
  readonly portfolio_name: string
  readonly strategy: 'direct' | 'indirect' | 'mixed'
  readonly currency: CurrencyCode
  readonly external_ref: string | null
  readonly fund: RecordId<'investments.fund'>

  private constructor(fields: Portfolio) {
    this.id = fields.id
    this.portfolio_name = fields.portfolio_name
    this.strategy = fields.strategy
    this.currency = fields.currency
    this.external_ref = fields.external_ref
    this.fund = fields.fund
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; portfolio_name?: Text; strategy?: Portfolio['strategy'] | null; currency?: Text; external_ref?: Text; fund?: Text
  }>): Portfolio | undefined {
    const { portfolio_name, strategy, currency, fund } = fields
    if (!portfolio_name?.trim() || !strategy || !isCurrencyCode(currency) || !fund) return
    return new Portfolio({
      id: fields.id ?? '',
      portfolio_name,
      strategy,
      currency: currency as CurrencyCode,
      external_ref: fields.external_ref ?? null,
      fund,
    })
  }
}

export class PortfolioAcquisition implements ObjectContract<'investments.portfolio_acquisition'> {
  readonly id: RecordId<'investments.portfolio_acquisition'>
  readonly acquisition_date: CalendarDay
  readonly effective_date: CalendarDay
  readonly consideration: Money
  readonly purchase_consideration: `${number}`
  readonly currency: CurrencyCode
  readonly recourse_type: 'non_recourse' | 'limited_recourse' | 'full_recourse'
  readonly regulatory_evidence_ref: string
  readonly shariah_review_ref: string | null
  readonly external_ref: string | null
  readonly portfolio: RecordId<'investments.portfolio'>
  readonly acquisition_originator: RecordId<'directory.organization'>
  readonly acquisition_servicer: RecordId<'directory.organization'> | null
  readonly acquisition_source: RecordId<'source_material.material'> | null

  private constructor(fields: Omit<PortfolioAcquisition, 'purchase_consideration' | 'currency'>) {
    this.id = fields.id
    this.acquisition_date = fields.acquisition_date
    this.effective_date = fields.effective_date
    this.consideration = fields.consideration
    this.purchase_consideration = fields.consideration.amount
    this.currency = fields.consideration.currency
    this.recourse_type = fields.recourse_type
    this.regulatory_evidence_ref = fields.regulatory_evidence_ref
    this.shariah_review_ref = fields.shariah_review_ref
    this.external_ref = fields.external_ref
    this.portfolio = fields.portfolio
    this.acquisition_originator = fields.acquisition_originator
    this.acquisition_servicer = fields.acquisition_servicer
    this.acquisition_source = fields.acquisition_source
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; acquisition_date?: Text; effective_date?: Text; purchase_consideration?: Text; currency?: Text
    recourse_type?: PortfolioAcquisition['recourse_type'] | null; regulatory_evidence_ref?: Text
    shariah_review_ref?: Text; external_ref?: Text; portfolio?: Text
    acquisition_originator?: Text; acquisition_servicer?: Text; acquisition_source?: Text
  }>): PortfolioAcquisition | undefined {
    const consideration = Money.of(fields.purchase_consideration, fields.currency)
    const { acquisition_date, effective_date, recourse_type, regulatory_evidence_ref, portfolio, acquisition_originator } = fields
    if (!consideration?.isPositive() || !acquisition_date || !effective_date || !validDay(acquisition_date) || !validDay(effective_date)) return
    if (!recourse_type || !regulatory_evidence_ref?.trim() || !portfolio || !acquisition_originator) return
    return new PortfolioAcquisition({
      id: fields.id ?? '',
      acquisition_date,
      effective_date,
      consideration,
      recourse_type,
      regulatory_evidence_ref,
      shariah_review_ref: fields.shariah_review_ref ?? null,
      external_ref: fields.external_ref ?? null,
      portfolio,
      acquisition_originator,
      acquisition_servicer: fields.acquisition_servicer ?? null,
      acquisition_source: fields.acquisition_source ?? null,
    })
  }
}

export class InvestmentPosition implements ObjectContract<'investments.investment_position'> {
  readonly id: RecordId<'investments.investment_position'>
  readonly state: ObjectContract<'investments.investment_position'>['state']
  readonly position_label: string
  readonly acquisition_mode: 'direct' | 'indirect'
  readonly effective_date: CalendarDay
  readonly currency: CurrencyCode
  readonly external_ref: string | null
  readonly portfolio: RecordId<'investments.portfolio'>
  readonly acquisition: RecordId<'investments.portfolio_acquisition'> | null

  private constructor(fields: InvestmentPosition) {
    this.id = fields.id
    this.state = fields.state
    this.position_label = fields.position_label
    this.acquisition_mode = fields.acquisition_mode
    this.effective_date = fields.effective_date
    this.currency = fields.currency
    this.external_ref = fields.external_ref
    this.portfolio = fields.portfolio
    this.acquisition = fields.acquisition
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; state?: InvestmentPosition['state'] | null; position_label?: Text
    acquisition_mode?: InvestmentPosition['acquisition_mode'] | null; effective_date?: Text; currency?: Text
    external_ref?: Text; portfolio?: Text; acquisition?: Text
  }>): InvestmentPosition | undefined {
    const { state, position_label, acquisition_mode, effective_date, currency, portfolio } = fields
    if (!state || !position_label?.trim() || !acquisition_mode || !effective_date || !validDay(effective_date) || !isCurrencyCode(currency) || !portfolio) return
    return new InvestmentPosition({
      id: fields.id ?? '',
      state,
      position_label,
      acquisition_mode,
      effective_date,
      currency: currency as CurrencyCode,
      external_ref: fields.external_ref ?? null,
      portfolio,
      acquisition: fields.acquisition ?? null,
    })
  }
}

export class PositionRight implements ObjectContract<'investments.position_right'> {
  readonly id: RecordId<'investments.position_right'>
  readonly ownership_share_pct: `${number}`
  readonly effective_date: CalendarDay
  readonly end_date: CalendarDay | null
  readonly transferred_rights_note: string | null
  readonly position: RecordId<'investments.investment_position'>
  readonly right_contract: RecordId<'financing_servicing.financing_contract'>

  private constructor(fields: PositionRight) {
    this.id = fields.id
    this.ownership_share_pct = fields.ownership_share_pct
    this.effective_date = fields.effective_date
    this.end_date = fields.end_date
    this.transferred_rights_note = fields.transferred_rights_note
    this.position = fields.position
    this.right_contract = fields.right_contract
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; ownership_share_pct?: Text; effective_date?: Text; end_date?: Text
    transferred_rights_note?: Text; position?: Text; right_contract?: Text
  }>): PositionRight | undefined {
    const { ownership_share_pct, effective_date, end_date, position, right_contract } = fields
    const scaled = parseSharePct(ownership_share_pct)
    if (!scaled || scaled <= 0n || scaled > ONE_HUNDRED_PCT || !effective_date || !validDay(effective_date) || !position || !right_contract) return
    if (end_date && (!validDay(end_date) || end_date < effective_date)) return
    return new PositionRight({
      id: fields.id ?? '',
      ownership_share_pct: ownership_share_pct!.trim() as `${number}`,
      effective_date,
      end_date: end_date ?? null,
      transferred_rights_note: fields.transferred_rights_note ?? null,
      position,
      right_contract,
    })
  }
}

export class PositionValuation implements ObjectContract<'investments.position_valuation'> {
  readonly id: RecordId<'investments.position_valuation'>
  readonly as_of: CalendarDay
  readonly carrying_money: Money
  readonly carrying_amount: `${number}`
  readonly currency: CurrencyCode
  readonly ecl_allowance: `${number}`
  readonly ifrs9_stage: 'stage_1' | 'stage_2' | 'stage_3'
  readonly valuation_method: 'amortized_cost' | 'fair_value'
  readonly notes: string | null
  readonly position: RecordId<'investments.investment_position'>

  private constructor(fields: Omit<PositionValuation, 'carrying_amount' | 'currency'>) {
    this.id = fields.id
    this.as_of = fields.as_of
    this.carrying_money = fields.carrying_money
    this.carrying_amount = fields.carrying_money.amount
    this.currency = fields.carrying_money.currency
    this.ecl_allowance = fields.ecl_allowance
    this.ifrs9_stage = fields.ifrs9_stage
    this.valuation_method = fields.valuation_method
    this.notes = fields.notes
    this.position = fields.position
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; as_of?: Text; currency?: Text; carrying_amount?: Text; ecl_allowance?: Text
    ifrs9_stage?: PositionValuation['ifrs9_stage'] | null; valuation_method?: PositionValuation['valuation_method'] | null
    notes?: Text; position?: Text
  }>): PositionValuation | undefined {
    const carrying = Money.of(fields.carrying_amount, fields.currency)
    const ecl = Money.of(fields.ecl_allowance, fields.currency)
    const { as_of, ifrs9_stage, valuation_method, position } = fields
    if (!carrying || carrying.isNegative() || !ecl || ecl.isNegative()) return
    if (ecl.minor > carrying.minor) return
    if (!as_of || !validDay(as_of) || !ifrs9_stage || !valuation_method || !position) return
    return new PositionValuation({
      id: fields.id ?? '',
      as_of,
      carrying_money: carrying,
      ecl_allowance: ecl.amount,
      ifrs9_stage,
      valuation_method,
      notes: fields.notes ?? null,
      position,
    })
  }
}
