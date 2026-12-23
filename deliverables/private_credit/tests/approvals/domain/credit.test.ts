/** Beneficiary exposure, Murabaha servicing, and financier positions reconstructed at a reporting date. @module */
import { test } from 'node:test'
import { FinancingContract, reconcileAgreedProfit, type FinancingContractState } from '#domain/financing_servicing'
import { effectiveLimit, assessRatio } from '#domain/covenants'
import { marginCorrection, evidenceMatches, validEvidenceRange } from '#domain/terms'
import { Approval } from '#tests/harness/approval'
import { effectiveShares, measureExposure, servicingPosition, settlement, withinFundingWindow } from '#domain/calculations'
import { Money } from '@a27/ontology-sdk/values'

function allocation() {
  const currency = 'SAR', effective_date = '2026-01-01', facility = 'wadi'
  return {
    facility, currency, capacity: '150',
    commitments: [
      { id: 'a', lender: 'dune', commitment_facility: facility, amount: '105', currency, effective_date },
      { id: 'b', lender: 'coast', commitment_facility: facility, amount: '45', currency, effective_date },
    ],
  }
}

function exposure() {
  const { currency, facility } = allocation()
  return {
    as_of: '2026-02-28',
    borrowerLimit: { id: 'limit', borrower: 'borrower', currency, limit_amount: '100', effective_date: '2026-01-01' },
    facilities: [{
      ...allocation(), borrower: 'borrower', revolving: false,
      contracts: [
        { id: 'd1', contract_facility: facility, currency, purchase_cost: '110', value_date: '2026-02-01', state: 'repaid' },
        { id: 'd2', contract_facility: facility, currency, purchase_cost: '25', value_date: '2026-03-01', state: 'funded' },
        { id: 'd3', contract_facility: facility, currency, purchase_cost: '15', value_date: '2026-02-01', state: 'approved' },
      ],
      receipts: [
        { id: 'r1', financing_contract: 'd1', amount: '10', currency, value_date: '2026-02-28', state: 'settled' },
        { id: 'r2', financing_contract: 'd1', amount: '100', currency, value_date: '2026-03-01', state: 'settled' },
        { id: 'r3', financing_contract: 'd2', amount: '25', currency, value_date: '2026-03-01', state: 'pending' },
      ],
    }],
  }
}

test('dated drawdown balances reconcile with principal without applying a pending repayment', () => {
  // Given one repaid contract, another funded contract with a pending receipt, and one approval
  const [line] = exposure().facilities
  // When the reader looks back across the two settlement dates
  const timeline = ['2026-01-31', '2026-02-01', '2026-02-28', '2026-03-01'].map(day => {
    const position = servicingPosition(line, day)
    if (!position.ok) return position.error.code
    const { balance, principal } = position.value
    return { day, balances: ['d1', 'd2', 'd3', 'unknown'].map(id => balance(id)?.amount ?? null), cents: String(principal) }
  })
  // Then an unknown contract stays unknown, even when the facility owes nothing
  Approval.verify(import.meta.url, 'balances', timeline)
})

test('lender shares are counted in the minor units of the facility currency', () => {
  const shares = (currency: string, capacity: string, first: string, second: string) => {
    const base = allocation()
    const result = effectiveShares({ ...base, currency, capacity, as_of: '2026-01-31', transfers: [],
      commitments: base.commitments.map((row, index) => ({ ...row, currency, amount: index ? second : first })) })
    return result.ok ? [result.value.total_amount, ...result.value.shares.map(row => row.amount + ' ' + row.percentage)] : result.error.code
  }
  Approval.verify(import.meta.url, 'currencies', {
    riyals: shares('SAR', '150.50', '100.25', '50.25'),
    dinars: shares('KWD', '150.505', '100.250', '50.255'),
    yen: shares('JPY', '15000', '10000', '5000'),
    finerRiyals: shares('SAR', '150.505', '100.250', '50.255'),
    finerYen: shares('JPY', '150.5', '100', '50.5'),
    zeroShare: shares('SAR', '150', '150', '0'),
  })
})

function decideContract(line: Parameters<FinancingContract['fits']>[0], row: { id: string; state: string; purchase_cost: string; currency: string; value_date: string; contract_facility: string }) {
  return FinancingContract.of({ title: 'Contract', ...row, state: row.state as FinancingContractState })!.fits(line)
}

test('a funding decision uses the approved economics and the whole ledger', () => {
  const { currency, facility } = allocation()
  const proposed = { id: 'd2', contract_facility: facility, state: 'approved', purchase_cost: '20', currency, value_date: '2026-02-14' }
  const line = {
    ...allocation(), revolving: false, receipts: [],
    contracts: [{ ...proposed, id: 'd1', purchase_cost: '110', state: 'funded' }, proposed],
  }
  const settled = exposure().facilities[0]
  const fund = { ...proposed, state: 'funded' }
  const requested = { ...line, contracts: [line.contracts[0], { ...proposed, state: 'requested' }] }
  Approval.verify(import.meta.url, 'drawdown', {
    same: decideContract(line, fund),
    smaller: decideContract(line, { ...fund, purchase_cost: '10' }),
    larger: decideContract(line, { ...fund, purchase_cost: '90' }),
    currency: decideContract(line, { ...fund, currency: 'USD' }),
    date: decideContract(line, { ...fund, value_date: '2026-02-15' }),
    facility: decideContract(line, { ...fund, contract_facility: 'other' }),
    skipApproval: decideContract(requested, fund),
    cancellation: decideContract(line, { ...fund, state: 'cancelled' }),
    cancelFunded: decideContract(line, { ...line.contracts[0], state: 'cancelled' }),
    reopenRepaid: decideContract(settled, { ...settled.contracts[0], state: 'requested' }),
    original: proposed.state,
  })
})

test('a drawdown is read whole and keeps its terms as money, not as the characters typed', () => {
  const { currency, facility } = allocation()
  const row = { id: 'd1', contract_facility: facility, state: 'requested', purchase_cost: '20', currency, value_date: '2026-02-14' }
  const line = { ...allocation(), revolving: false, receipts: [], contracts: [row] }
  const read = (fields: Partial<typeof row & { title: string }>) =>
    FinancingContract.of({ title: 'Contract', ...row, ...fields, state: (fields.state ?? 'approved') as FinancingContractState })
  Approval.verify(import.meta.url, 'drawdown_class', {
    sameAmount: read({ purchase_cost: '20.00' })!.fits(line),
    otherAmount: read({ purchase_cost: '20.01' })!.fits(line),
    principal: read({})!.purchase_cost_money.toString(),
    untitled: read({ title: '' }) ?? 'not read',
    finerThanCurrency: read({ purchase_cost: '20.005' }) ?? 'not read',
    unknownCurrency: read({ currency: 'ABC' }) ?? 'not read',
    final: [read({ state: 'funded' })!.final, read({})!.final],
  })
})

test('exposure counts funded principal through each settlement date and includes the limit itself', () => {
  const input = exposure()
  const readings = ['2026-01-31', '2026-02-27', '2026-02-28', '2026-03-01'].map(as_of => {
    const result = measureExposure({ ...input, as_of })
    if (!result.ok) return result.error.code
    const { outstanding_amount, headroom, outcome } = result.value
    return { as_of: result.value.as_of, outstanding_amount, headroom, outcome }
  })
  Approval.verify(import.meta.url, 'cutoffs', readings)
})

test('one immutable snapshot preserves exact positions and the source values of a historic exposure', () => {
  const input = exposure()
  const capacity = '99999999999999999.99', currency = 'SAR'
  const second = {
    facility: 'coast', borrower: 'borrower', revolving: false, currency, capacity,
    commitments: [{ id: 'c', lender: 'delta', commitment_facility: 'coast', amount: capacity, currency, effective_date: '2026-01-01' }],
    contracts: [{ id: 'dc', contract_facility: 'coast', currency, purchase_cost: capacity, value_date: input.as_of, state: 'funded' }],
    receipts: [],
  }
  const result = measureExposure({ ...input, facilities: [...input.facilities, second] })
  input.borrowerLimit.limit_amount = '200'
  input.facilities[0].receipts[0].amount = '20'
  if (!result.ok) return Approval.verify(import.meta.url, 'history', result.error.code)
  const { provenance, assessed_facilities, outstanding_amount, headroom, outcome } = result.value
  Approval.verify(import.meta.url, 'history', {
    assessed_facilities, outstanding_amount, headroom, outcome, version: provenance.version,
    limit: provenance.borrowerLimit.limit_amount, positions: provenance.positions,
    settlement: provenance.facilities.find(row => row.facility === 'wadi')?.receipts[0].amount,
    locked: [result.value, provenance, provenance.borrowerLimit, provenance.facilities, provenance.positions[0],
      provenance.facilities[0].contracts[0]].every(Object.isFrozen),
  })
})

function shares() {
  const { commitments: [a, b], ...terms } = allocation()
  return {
    ...terms, as_of: '2026-03-01',
    commitments: [{ ...a, amount: '55' }, b, { ...a, id: 'c', amount: '50' }],
    transfers: [
      { id: 't2', source_commitment: 'b', target_commitment: 'c', effective_date: '2026-03-01', amount: '5', currency: 'SAR' },
      { id: 't1', source_commitment: 'a', target_commitment: 'b', effective_date: '2026-02-01', amount: '30', currency: 'SAR' },
    ],
  }
}

test('effective shares include each transfer from its effective date and combine a lender’s commitments', () => {
  const input = shares()
  const positions = ['2026-01-31', '2026-02-01', '2026-03-01'].map(as_of => {
    const result = effectiveShares({ ...input, as_of })
    if (!result.ok) return result.error.code
    return { as_of: result.value.as_of, total: result.value.total_amount, lenders: result.value.shares }
  })
  Approval.verify(import.meta.url, 'shares', { positions, order: input.transfers.map(row => row.id) })
})

test('a transfer must conserve the facility allocation without overdrawing any source commitment', () => {
  type Ledger = ReturnType<typeof shares>
  const cases: Record<string, (input: Ledger) => void> = {
    before_start: row => { row.as_of = '2025-12-31' },
    impossible_day: row => { row.as_of = '2026-02-29' },
    malformed_date: row => { row.transfers[0].effective_date = '2026-2-01' },
    predates_commitment: row => { row.transfers[0].effective_date = '2025-12-31' },
    inconsistent_start: row => { row.commitments[0].effective_date = '2026-01-02' },
    wrong_facility: row => { row.commitments[0].commitment_facility = 'other' },
    empty_lender: row => { row.commitments[0].lender = ' ' },
    incomplete: row => { row.commitments.pop() },
    duplicate_commitment: row => { row.commitments[0].id = 'b' },
    duplicate_transfer: row => { row.transfers[0].id = 't1' },
    other_currency: row => { row.transfers[1].currency = 'USD' },
    mixed_allocation: row => { row.commitments[0].currency = 'USD' },
    zero: row => { row.transfers[1].amount = '0.00' },
    rounded: row => { row.transfers[1].amount = '0.001' },
    negative: row => { row.transfers[1].amount = '-1' },
    unknown_target: row => { row.transfers[1].target_commitment = 'missing' },
    same_lender: row => { row.transfers[1].target_commitment = 'c' },
    exceeds_source: row => { row.transfers[1].amount = '55.01' },
    insufficient_before_inflow: row => {
      row.transfers[0].amount = '50'
      row.transfers[0].effective_date = '2026-01-31'
    },
  }
  const results = Object.entries(cases).map(([name, change]) => {
    const input = shares()
    change(input)
    const previous = JSON.stringify(input)
    const result = effectiveShares(input)
    return [name, previous !== JSON.stringify(input) ? 'changed input' : result.ok ? 'accepted' : result.error.code]
  })
  Approval.verify(import.meta.url, 'transfer_refusals', Object.fromEntries(results))
})

test('only distinct facilities in the limit currency, period and borrower scope enter the report', () => {
  const input = exposure()
  const [facility] = input.facilities
  const borrowerLimit = { ...input.borrowerLimit, effective_date: input.as_of, end_date: input.as_of }
  const reading = (overrides: Partial<typeof input> = {}) => {
    const result = measureExposure({ ...input, borrowerLimit, ...overrides })
    return result.ok ? result.value.outstanding_amount : result.error.code
  }
  Approval.verify(import.meta.url, 'scope', {
    active: reading(),
    before: reading({ as_of: '2026-02-27' }),
    after: reading({ as_of: '2026-03-01' }),
    invalid_date: reading({ as_of: '2026-02-30' }),
    invalid_limit: reading({ borrowerLimit: { ...borrowerLimit, limit_amount: '1e2' } }),
    missing_limit_id: reading({ borrowerLimit: { ...borrowerLimit, id: '' } }),
    empty: reading({ facilities: [] }),
    duplicate: reading({ facilities: [facility, facility] }),
    wrong_borrower: reading({ facilities: [{ ...facility, borrower: 'other' }] }),
    currency: reading({ facilities: [{ ...facility, currency: 'USD' }] }),
  })
})

test('only a complete and internally consistent servicing ledger can contribute principal', () => {
  type Facility = ReturnType<typeof exposure>['facilities'][number]
  const cases: Record<string, (row: Facility) => void> = {
    allocation_missing: row => { row.commitments = [] },
    incomplete_capacity: row => { row.commitments[1].amount = '44' },
    other_draw_scope: row => { row.contracts[0].contract_facility = 'elsewhere' },
    unknown_draw_state: row => { row.contracts[0].state = 'approvedd' },
    duplicate_draw: row => { row.contracts[2].id = 'd1' },
    early_draw: row => { row.contracts[0].value_date = '2025-12-31' },
    wrong_draw_currency: row => { row.contracts[0].currency = 'USD' },
    unknown_payment_state: row => { row.receipts[0].state = 'settledd' },
    wrong_payment_currency: row => { row.receipts[0].currency = 'USD' },
    duplicate_payment: row => { row.receipts[2].id = 'r1' },
    unfunded: row => { row.receipts[0].financing_contract = 'd3' },
    orphan: row => { row.receipts[0].financing_contract = 'missing' },
    early_payment: row => { row.receipts[0].value_date = '2026-01-31' },
    overpayment: row => { row.receipts[0].amount = '10.01' },
    excess_pending: row => { row.receipts[2].amount = '25.01' },
    closed_with_balance: row => { row.receipts[1].state = 'pending' },
    open_after_full_payment: row => { row.contracts[0].state = 'funded' },
    over_reserved: row => { row.contracts[2].purchase_cost = '15.01' },
  }
  const results = Object.entries(cases).map(([name, change]) => {
    const input = exposure()
    change(input.facilities[0])
    const result = measureExposure(input)
    return [name, result.ok ? 'accepted' : result.error.code]
  })
  Approval.verify(import.meta.url, 'servicing', Object.fromEntries(results))
})

test('an unfunded facility contributes zero and only settled revolving payments restore capacity', () => {
  const input = exposure()
  const [facility] = input.facilities
  const empty = { ...facility, commitments: [], contracts: [], receipts: [] }
  const redraw = structuredClone(facility)
  redraw.contracts[1].purchase_cost = '75'
  const early = structuredClone(redraw)
  early.contracts[1].value_date = '2026-02-27'
  const incomplete = structuredClone(empty)
  Reflect.deleteProperty(incomplete, 'receipts')
  function report(row: typeof facility, revolving: boolean, as_of = '2026-03-01') {
    const result = measureExposure({ ...input, as_of, facilities: [{ ...row, revolving }] })
    return result.ok ? result.value.outstanding_amount : result.error.code
  }
  Approval.verify(import.meta.url, 'capacity', {
    empty: report(empty, false),
    missing: report(incomplete, false),
    term: report(redraw, false),
    revolving: report(redraw, true),
    early: report(early, true),
  })
})

test('funding uses inclusive contractual dates', () => {
  const start = '2028-02-29', end = '2028-04-30'
  const dates = ['2028-02-28', start, end, '2028-05-01'].map(day => withinFundingWindow(day, start, end))
  Approval.verify(import.meta.url, 'window', {
    dates,
    openStart: withinFundingWindow(start, undefined, end),
    openEnd: withinFundingWindow(end, start),
    unbounded: withinFundingWindow(end),
    malformed: withinFundingWindow('2027-02-29'),
    impossible: withinFundingWindow(end, '2028-02-30'),
    reversed: withinFundingWindow(start, end, start),
  })
})

test('settlement proposes closure only when the exact outstanding balance is paid', () => {
  const [facility] = exposure().facilities
  const copy = structuredClone(facility)
  const propose = (id: string) => {
    const result = settlement(facility, id)
    return result.ok ? result.value : result.error.code
  }
  const exact = propose('r3')
  const duplicate = propose('r1')
  const unchanged = JSON.stringify(copy) === JSON.stringify(facility)
  facility.receipts[2].amount = '24.99'
  const partial = propose('r3')
  facility.receipts[2].amount = '25.01'
  Approval.verify(import.meta.url, 'settlement', { exact, duplicate, unchanged, partial, overpaid: propose('r3') })
})

test('Murabaha settlement refuses closing on purchase cost alone and closes at full sale price', () => {
  // Given a Murabaha contract: SAR 80,000 purchase cost + SAR 8,250 agreed profit = SAR 88,250 sale price
  const currency = 'SAR', facility = 'mur-fac'
  const baseLine = {
    facility, currency, capacity: '100000.00', revolving: false,
    commitments: [{ id: 'c1', lender: 'fin1', commitment_facility: facility, amount: '100000.00', currency, effective_date: '2026-01-01' }],
    contracts: [{
      id: 'mc1', contract_facility: facility, state: 'funded',
      purchase_cost: '80000.00', agreed_profit: '8250.00', sale_price: '88250.00',
      currency, value_date: '2026-02-01',
    }],
  }
  const atCostOnly = settlement({
    ...baseLine,
    receipts: [{ id: 'r1', financing_contract: 'mc1', state: 'pending', amount: '80000.00', currency, value_date: '2026-06-01' }],
  }, 'r1')
  const atFullSalePrice = settlement({
    ...baseLine,
    receipts: [
      { id: 'r1', financing_contract: 'mc1', state: 'settled', amount: '10000.00', currency, value_date: '2026-03-01' },
      { id: 'r2', financing_contract: 'mc1', state: 'pending', amount: '78250.00', currency, value_date: '2026-06-01' },
    ],
    allocations: [
      { id: 'a1', receipt: 'r1', obligation: 'o1', currency, purchase_cost_amount: '8500.00', profit_amount: '1500.00' },
      { id: 'a2', receipt: 'r2', obligation: 'o2', currency, purchase_cost_amount: '71500.00', profit_amount: '6750.00' },
    ],
  }, 'r2')
  const pricingMatch = reconcileAgreedProfit({
    purchase_cost: Money.of('80000.00', 'SAR')!,
    agreed_profit: Money.of('8250.00', 'SAR')!,
    value_date: '2026-02-01',
    maturity_date: '2027-02-01',
    pricing: { rate_type: 'profit_rate', benchmark: 'SAIBOR 3M', margin_bps: '275' },
  })
  const pricingInterest = reconcileAgreedProfit({
    purchase_cost: Money.of('80000.00', 'SAR')!,
    agreed_profit: Money.of('8250.00', 'SAR')!,
    value_date: '2026-02-01',
    maturity_date: '2027-02-01',
    pricing: { rate_type: 'interest', benchmark: 'SAIBOR 3M', margin_bps: '275' },
  })
  const pricingTooLow = reconcileAgreedProfit({
    purchase_cost: Money.of('80000.00', 'SAR')!,
    agreed_profit: Money.of('1000.00', 'SAR')!,
    value_date: '2026-02-01',
    maturity_date: '2027-02-01',
    pricing: { rate_type: 'profit_rate', benchmark: 'SAIBOR 3M', margin_bps: '275' },
  })
  const pricingOverridden = reconcileAgreedProfit({
    purchase_cost: Money.of('80000.00', 'SAR')!,
    agreed_profit: Money.of('1000.00', 'SAR')!,
    value_date: '2026-02-01',
    maturity_date: '2027-02-01',
    pricing: { rate_type: 'profit_rate', benchmark: 'SAIBOR 3M', margin_bps: '275' },
    pricing_override_reason: 'Committee approval #2026-11',
  })
  Approval.verify(import.meta.url, 'murabaha_settlement', {
    atCostOnly: atCostOnly.ok ? atCostOnly.value : atCostOnly.error.code,
    atFullSalePrice: atFullSalePrice.ok ? atFullSalePrice.value : atFullSalePrice.error.code,
    pricingMatch: pricingMatch.ok,
    pricingInterest: pricingInterest.ok ? 'ok' : pricingInterest.code,
    pricingTooLow: pricingTooLow.ok ? 'ok' : pricingTooLow.code,
    pricingOverridden: pricingOverridden.ok,
  })
})

test('a reviewed margin follows its selected evidence and requires a correction for a different price', () => {
  const review = { agreement: 'line', field: 'margin_bps', decided_value: '310', evidence: 'excerpt', decision: 'correct' }
  const source = { ...review, value: '310', quote: '310 bps', document_revision: 'signed' }
  const result = (before: string, change = review) => {
    const proposed = marginCorrection(before, 'excerpt', change)
    return proposed.ok ? proposed.value : proposed.error.code
  }
  const changed = result('350')
  Approval.verify(import.meta.url, 'terms', {
    source: evidenceMatches(review, source, 'signed'),
    draft: evidenceMatches(review, source, 'draft'),
    wrongQuote: evidenceMatches(review, { ...source, value: '315' }, 'signed'),
    missing: evidenceMatches(review, undefined, 'signed'),
    validRange: validEvidenceRange(0, 5), emptyRange: validEvidenceRange(5, 5),
    changed, unchanged: result('310'), acceptedMismatch: result('350', { ...review, decision: 'accept' }),
    switched: result('350', { ...review, evidence: 'different' }), amount: result('350', { ...review, decided_value: '3e2' }),
  })
})

test('a dated override selects one limit and keeps exact precision on both sides of the test', () => {
  const day = '2027-03-31'
  const base = { id: 'base', threshold: '3.50', effective_date: '2026-12-31', test_dates: [] }
  const letter = { ...base, id: 'letter', overrides: 'base', threshold: '4.00',
    amendment: { effective_date: '2027-01-01', test_dates: [day] } }
  const chosen = (result: ReturnType<typeof effectiveLimit>) => result.ok ? result.value.id : result.error
  const amended = effectiveLimit([base, letter], day)
  const after = effectiveLimit([base, letter], '2027-06-30')
  const ambiguous = effectiveLimit([base, letter, { ...letter, id: 'second' }], day)
  Approval.verify(import.meta.url, 'covenants', {
    amended: chosen(amended), after: chosen(after), ambiguous: chosen(ambiguous),
    missing: chosen(effectiveLimit([letter], day)), early: chosen(effectiveLimit([base, letter], '2020-01-01')),
    equal: assessRatio('4.0000', 'lte', '4.00'),
    above: assessRatio('4.00000000000000000001', 'lte', '4.00'),
    below: assessRatio('3.99999999999999999999', 'gte', '4.00'),
    belowLimit: ['3.99', '4.0', '4.01'].map(ratio => assessRatio(ratio, 'lt', '4.00')),
    aboveLimit: ['3.99', '4.0', '4.01'].map(ratio => assessRatio(ratio, 'gt', '4.00')),
    invalid: assessRatio('4e0', 'lte', '4.00') ?? null,
  })
})
