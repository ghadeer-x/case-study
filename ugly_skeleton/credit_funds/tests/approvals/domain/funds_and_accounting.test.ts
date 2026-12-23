import assert from 'node:assert/strict'
import test from 'node:test'
import { Money } from '@a27/ontology-sdk/values'
import {
  Account,
  arrearsBucket,
  computeTrialBalance,
  eligibleDirectBeneficiary,
  isBalancedJournal,
  JournalEntry,
  JournalLine,
  PositionValuation,
  totalOwnershipWithin100Pct,
  withinFundMaturity,
  withinGroupConcentrationLimit,
} from '../../../src/public_api'
import { positionRight } from '#application/aggregates/investments/position_right'
import { positionValuation } from '#application/aggregates/investments/position_valuation'
import { journalEntry } from '#application/aggregates/accounting/journal_entry'
import type { ObjectView } from '@a27/ontology-sdk/rules'

type MockRow = Readonly<{ id: string; state?: string; values: Record<string, string>; links: Record<string, string> }>

function mockView(records: Record<string, MockRow[]>): ObjectView {
  return {
    all: (object: string) => (records[object] ?? []) as never,
    one: (object: string, id?: string | null) =>
      (id ? (records[object] ?? []).find(r => r.id === id) : undefined) as never,
    covers: () => true,
  } as unknown as ObjectView
}

test('PositionValuation validates non-negative carrying & ECL <= carrying', () => {
  const ok = PositionValuation.of({
    id: 'v1',
    position: 'p1',
    as_of: '2026-03-31',
    currency: 'SAR',
    carrying_amount: '1000000.00',
    ecl_allowance: '25000.00',
    ifrs9_stage: 'stage_1',
    valuation_method: 'amortized_cost',
  })
  assert.ok(ok)
  assert.equal(ok.ecl_allowance, '25000.00')

  const badEcl = PositionValuation.of({
    id: 'v2',
    position: 'p1',
    as_of: '2026-03-31',
    currency: 'SAR',
    carrying_amount: '100000.00',
    ecl_allowance: '150000.00',
    ifrs9_stage: 'stage_3',
    valuation_method: 'amortized_cost',
  })
  assert.equal(badEcl, undefined)
})

test('position_valuation command refuses currency mismatch and ECL > carrying', () => {
  const view = mockView({
    'investments.investment_position': [
      { id: 'pos-1', state: 'active', values: { currency: 'SAR' }, links: { portfolio: 'port-1' } },
    ],
  })
  const mismatch = positionValuation.commands.record_valuation.execute({
    proposed: {
      id: 'v1',
      values: { as_of: '2026-03-31', currency: 'USD', carrying_amount: '100.00', ecl_allowance: '5.00', ifrs9_stage: 'stage_1', valuation_method: 'amortized_cost' },
      links: { position: 'pos-1' },
    } as never,
    state: '',
    scope: { view } as never,
  })
  assert.equal(mismatch.ok, false)

  const excessEcl = positionValuation.commands.record_valuation.execute({
    proposed: {
      id: 'v2',
      values: { as_of: '2026-03-31', currency: 'SAR', carrying_amount: '100.00', ecl_allowance: '120.00', ifrs9_stage: 'stage_3', valuation_method: 'amortized_cost' },
      links: { position: 'pos-1' },
    } as never,
    state: '',
    scope: { view } as never,
  })
  assert.equal(excessEcl.ok, false)
})

test('CMA < 25% same-group concentration expands across credit_risk.obligor_group members', () => {
  // Fund size = SAR 100,000,000 -> 25% cap = SAR 25,000,000 (strictly <)
  // Org A (parent) has SAR 15M direct contract; Org B (subsidiary in same obligor_group) adds SAR 12M -> 27M >= 25M -> REFUSED!
  const view = mockView({
    'investments.fund': [
      { id: 'fund-1', state: 'active', values: { currency: 'SAR', regulatory_fund_size: '100000000.00', fund_end_date: '2032-12-31' }, links: {} },
    ],
    'investments.portfolio': [
      { id: 'port-1', values: { currency: 'SAR', strategy: 'direct' }, links: { fund: 'fund-1' } },
    ],
    'investments.investment_position': [
      { id: 'pos-a', state: 'active', values: { acquisition_mode: 'direct', currency: 'SAR' }, links: { portfolio: 'port-1' } },
      { id: 'pos-b', state: 'active', values: { acquisition_mode: 'direct', currency: 'SAR' }, links: { portfolio: 'port-1' } },
    ],
    'investments.position_right': [
      { id: 'pr-a', values: { ownership_share_pct: '100', effective_date: '2026-01-01' }, links: { position: 'pos-a', right_contract: 'fc-a' } },
    ],
    'financing_servicing.financing_contract': [
      { id: 'fc-a', state: 'funded', values: { currency: 'SAR', purchase_cost: '15000000.00', maturity_date: '2029-12-31' }, links: { contract_facility: 'fac-a' } },
      { id: 'fc-b', state: 'funded', values: { currency: 'SAR', purchase_cost: '12000000.00', maturity_date: '2029-12-31' }, links: { contract_facility: 'fac-b' } },
    ],
    'facilities.facility': [
      { id: 'fac-a', state: 'active', values: {}, links: { agreement: 'agr-a' } },
      { id: 'fac-b', state: 'active', values: {}, links: { agreement: 'agr-b' } },
    ],
    'facilities.agreement_party': [
      { id: 'ap-a', state: 'named', values: { role: 'beneficiary', beneficiary_type: 'corporate' }, links: { agreement: 'agr-a', party: 'org-a' } },
      { id: 'ap-b', state: 'named', values: { role: 'beneficiary', beneficiary_type: 'corporate' }, links: { agreement: 'agr-b', party: 'org-b' } },
    ],
    'credit_risk.obligor_group_member': [
      { id: 'gm-1', state: 'active', values: { relationship_kind: 'parent' }, links: { obligor_group: 'grp-1', organization: 'org-a' } },
      { id: 'gm-2', state: 'active', values: { relationship_kind: 'subsidiary' }, links: { obligor_group: 'grp-1', organization: 'org-b' } },
    ],
  })

  const res = positionRight.commands.add_position_right.execute({
    proposed: {
      id: 'pr-b',
      values: { ownership_share_pct: '100', effective_date: '2026-02-01' },
      links: { position: 'pos-b', right_contract: 'fc-b' },
    } as never,
    state: '',
    scope: { view } as never,
  })
  assert.equal(res.ok, false)
  if (!res.ok) assert.equal(res.reasons?.[0]?.key, 'cma_group_concentration_exceeded')
})

test('journal_entry enforces at most one typed posting link and matching currency', () => {
  const view = mockView({
    'accounting.accounting_book': [
      { id: 'book-1', values: { currency: 'SAR' }, links: {} },
    ],
    'financing_servicing.financing_contract': [
      { id: 'fc-1', state: 'funded', values: { currency: 'SAR' }, links: {} },
    ],
    'financing_servicing.receipt': [
      { id: 'rc-1', state: 'settled', values: { currency: 'USD' }, links: {} },
    ],
  })
  const pending = new Set<string>()
  const twoSources = journalEntry.commands.post_journal.execute({
    proposed: {
      id: 'je-1',
      values: { currency: 'SAR', accounting_date: '2026-03-01', effective_date: '2026-03-01', description: 'test', policy_version: '2026.1' },
      links: { book: 'book-1', posting_contract: 'fc-1', posting_receipt: 'rc-1' },
    } as never,
    state: '',
    scope: { view } as never,
    pending,
  })
  assert.equal(twoSources.ok, false)

  const wrongCurrency = journalEntry.commands.post_journal.execute({
    proposed: {
      id: 'je-2',
      values: { currency: 'SAR', accounting_date: '2026-03-01', effective_date: '2026-03-01', description: 'test', policy_version: '2026.1' },
      links: { book: 'book-1', posting_receipt: 'rc-1' },
    } as never,
    state: '',
    scope: { view } as never,
    pending,
  })
  assert.equal(wrongCurrency.ok, false)

  const valid = journalEntry.commands.post_journal.execute({
    proposed: {
      id: 'je-3',
      values: { currency: 'SAR', accounting_date: '2026-03-01', effective_date: '2026-03-01', description: 'funding', policy_version: '2026.1' },
      links: { book: 'book-1', posting_contract: 'fc-1' },
    } as never,
    state: '',
    scope: { view } as never,
    pending,
  })
  assert.equal(valid.ok, true)
})

test('CMA helpers, 100% ownership cap, and double-entry trial balance hold', () => {
  assert.equal(withinGroupConcentrationLimit(Money.of('24999999.99', 'SAR')!, Money.of('100000000.00', 'SAR')!), true)
  assert.equal(withinGroupConcentrationLimit(Money.of('25000000.00', 'SAR')!, Money.of('100000000.00', 'SAR')!), false)
  assert.equal(withinFundMaturity('2030-01-01', '2030-12-31'), true)
  assert.equal(withinFundMaturity('2031-01-01', '2030-12-31'), false)
  assert.equal(eligibleDirectBeneficiary('corporate'), true)
  assert.equal(eligibleDirectBeneficiary('individual'), false)
  assert.equal(arrearsBucket(['2026-01-01'], '2026-04-15').bucket, '90_179')
  assert.equal(totalOwnershipWithin100Pct([
    { ownership_share_pct: '60', effective_date: '2026-01-01' },
    { ownership_share_pct: '40', effective_date: '2026-01-01' },
  ]), true)
  assert.equal(totalOwnershipWithin100Pct([
    { ownership_share_pct: '60', effective_date: '2026-01-01' },
    { ownership_share_pct: '41', effective_date: '2026-01-01' },
  ]), false)
  assert.equal(isBalancedJournal([
    { side: 'debit', amount: '500.00', currency: 'SAR' },
    { side: 'credit', amount: '500.00', currency: 'SAR' },
  ], 'SAR'), true)

  const acc1 = Account.of({ id: 'a1', book: 'b1', account_code: '1100', account_name: 'Murabaha Receivable', account_class: 'asset', normal_balance: 'debit' })!
  const acc2 = Account.of({ id: 'a2', book: 'b1', account_code: '1105', account_name: 'Deferred Murabaha Profit', account_class: 'contra_asset', normal_balance: 'credit' })!
  const je = JournalEntry.of({ id: 'j1', book: 'b1', state: 'posted', accounting_date: '2026-03-01', effective_date: '2026-03-01', currency: 'SAR', description: 'Book Murabaha', policy_version: '2026.1' })!
  const l1 = JournalLine.of({ id: 'l1', entry: 'j1', account: 'a1', side: 'debit', amount: '1000.00', currency: 'SAR' })!
  const l2 = JournalLine.of({ id: 'l2', entry: 'j1', account: 'a2', side: 'credit', amount: '1000.00', currency: 'SAR' })!
  const tb = computeTrialBalance({ currency: 'SAR', as_of: '2026-03-31', accounts: [acc1, acc2], entries: [je], lines: [l1, l2] })
  assert.equal(tb.balanced, true)
  assert.equal(tb.total_debits, '1000.00')
})
