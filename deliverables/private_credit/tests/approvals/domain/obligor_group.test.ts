/** Obligor-group membership uniqueness and group-level exposure aggregation across connected subsidiaries. @module */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ActionRequest, ObjectView } from '@a27/ontology-sdk/rules'
import { exposureChecks } from '#application/aggregates/exposure_check/exposure_checks'
import { obligorGroupMember } from '#application/aggregates/exposure_check/obligor_group_member'

type MockRecord = { id: string; title: string; state?: string; values: Record<string, unknown>; links: Record<string, unknown> }
type RecordsByObject = Record<string, MockRecord[]>

function mockView(records: RecordsByObject, titles: Record<string, string> = {}): ObjectView {
  const byObject = new Map<string, MockRecord[]>(Object.entries(records))
  const byId = new Map<string, MockRecord>()
  for (const rows of byObject.values()) {
    for (const row of rows) byId.set(row.id, row)
  }
  return {
    all: (object: string) => (byObject.get(object) ?? []) as never,
    one: (object: string, id: string | null | undefined) =>
      (id ? (byObject.get(object) ?? []).find(row => row.id === id) : undefined) as never,
    title: (id: string) => titles[id] ?? byId.get(id)?.title,
    container: () => undefined,
    complete: () => true,
    covers: () => true,
  } as unknown as ObjectView
}

test('obligor_group_member refuses duplicate active memberships in the same group', () => {
  const view = mockView({
    'credit_risk.obligor_group': [
      { id: 'grp-1', title: 'Najd Holding Group', values: { group_name: 'Najd Holding Group', external_ref: null }, links: {} },
    ],
    'credit_risk.obligor_group_member': [
      {
        id: 'mem-1', title: 'Sub A', state: 'active',
        values: { relationship_kind: 'subsidiary' },
        links: { obligor_group: 'grp-1', organization: 'org-a' },
      },
      {
        id: 'mem-removed', title: 'Sub Removed', state: 'removed',
        values: { relationship_kind: 'affiliate' },
        links: { obligor_group: 'grp-1', organization: 'org-old' },
      },
    ],
  })

  const run = (id: string, organization: string) =>
    obligorGroupMember.commands.add_group_member.execute({
      proposed: {
        id,
        values: { relationship_kind: 'subsidiary' },
        links: { obligor_group: 'grp-1', organization },
      },
      scope: { view },
    } as unknown as ActionRequest<'credit_risk.obligor_group_member'>)

  const duplicate = run('mem-dup', 'org-a')
  assert.equal(duplicate.ok, false)
  if (!duplicate.ok) assert.equal(duplicate.reasons?.[0]?.key, 'duplicate_group_member')

  const fresh = run('mem-2', 'org-b')
  assert.equal(fresh.ok, true)

  const rejoined = run('mem-rejoin', 'org-old')
  assert.equal(rejoined.ok, true)
})

test('exposure_check aggregates facilities across active obligor_group members and excludes removed or unrelated orgs', () => {
  const view = mockView(
    {
      'credit_risk.obligor_group': [
        { id: 'grp-1', title: 'Najd Holding Group', values: { group_name: 'Najd Holding Group', external_ref: 'CR-GRP-1' }, links: {} },
      ],
      'credit_risk.obligor_group_member': [
        { id: 'm1', title: 'm1', state: 'active', values: { relationship_kind: 'parent' }, links: { obligor_group: 'grp-1', organization: 'org-a' } },
        { id: 'm2', title: 'm2', state: 'active', values: { relationship_kind: 'subsidiary' }, links: { obligor_group: 'grp-1', organization: 'org-b' } },
        { id: 'm3', title: 'm3', state: 'removed', values: { relationship_kind: 'affiliate' }, links: { obligor_group: 'grp-1', organization: 'org-removed' } },
      ],
      'credit_risk.borrower_limit': [
        {
          id: 'lim-grp', title: 'Group Limit',
          values: { currency: 'SAR', limit_amount: '100000.00', effective_date: '2026-01-01', end_date: null },
          links: { borrower: null, obligor_group: 'grp-1' },
        },
        {
          id: 'lim-both', title: 'Ambiguous Limit',
          values: { currency: 'SAR', limit_amount: '100000.00', effective_date: '2026-01-01', end_date: null },
          links: { borrower: 'org-a', obligor_group: 'grp-1' },
        },
      ],
      'facilities.agreement': [
        { id: 'agr-a', title: 'Agr A', state: 'ready', values: {}, links: {} },
        { id: 'agr-b', title: 'Agr B', state: 'ready', values: {}, links: {} },
        { id: 'agr-r', title: 'Agr Removed', state: 'ready', values: {}, links: {} },
        { id: 'agr-x', title: 'Agr Unrelated', state: 'ready', values: {}, links: {} },
      ],
      'facilities.agreement_party': [
        { id: 'ap-a-b', title: 'Ben A', state: 'active', values: { role: 'beneficiary' }, links: { agreement: 'agr-a', party: 'org-a' } },
        { id: 'ap-a-f', title: 'Fin A', state: 'active', values: { role: 'financier' }, links: { agreement: 'agr-a', party: 'bank-1' } },
        { id: 'ap-b-b', title: 'Ben B', state: 'active', values: { role: 'beneficiary' }, links: { agreement: 'agr-b', party: 'org-b' } },
        { id: 'ap-b-f', title: 'Fin B', state: 'active', values: { role: 'financier' }, links: { agreement: 'agr-b', party: 'bank-1' } },
        { id: 'ap-r-b', title: 'Ben R', state: 'active', values: { role: 'beneficiary' }, links: { agreement: 'agr-r', party: 'org-removed' } },
        { id: 'ap-r-f', title: 'Fin R', state: 'active', values: { role: 'financier' }, links: { agreement: 'agr-r', party: 'bank-1' } },
        { id: 'ap-x-b', title: 'Ben X', state: 'active', values: { role: 'beneficiary' }, links: { agreement: 'agr-x', party: 'org-other' } },
        { id: 'ap-x-f', title: 'Fin X', state: 'active', values: { role: 'financier' }, links: { agreement: 'agr-x', party: 'bank-1' } },
      ],
      'facilities.facility': [
        { id: 'fac-a', title: 'Fac A', state: 'active', values: { currency: 'SAR', commitment_amount: '100000.00', draw_structure: 'term' }, links: { agreement: 'agr-a' } },
        { id: 'fac-b', title: 'Fac B', state: 'active', values: { currency: 'SAR', commitment_amount: '100000.00', draw_structure: 'term' }, links: { agreement: 'agr-b' } },
        { id: 'fac-r', title: 'Fac R', state: 'active', values: { currency: 'SAR', commitment_amount: '100000.00', draw_structure: 'term' }, links: { agreement: 'agr-r' } },
        { id: 'fac-x', title: 'Fac X', state: 'active', values: { currency: 'SAR', commitment_amount: '100000.00', draw_structure: 'term' }, links: { agreement: 'agr-x' } },
      ],
      'facilities.term_change': [],
      'lender_commitments.lender_commitment': [
        { id: 'lc-a', title: 'LC A', values: { amount: '100000.00', currency: 'SAR', effective_date: '2026-01-01' }, links: { commitment_facility: 'fac-a', commitment_lender: 'ap-a-f' } },
        { id: 'lc-b', title: 'LC B', values: { amount: '100000.00', currency: 'SAR', effective_date: '2026-01-01' }, links: { commitment_facility: 'fac-b', commitment_lender: 'ap-b-f' } },
        { id: 'lc-r', title: 'LC R', values: { amount: '100000.00', currency: 'SAR', effective_date: '2026-01-01' }, links: { commitment_facility: 'fac-r', commitment_lender: 'ap-r-f' } },
        { id: 'lc-x', title: 'LC X', values: { amount: '100000.00', currency: 'SAR', effective_date: '2026-01-01' }, links: { commitment_facility: 'fac-x', commitment_lender: 'ap-x-f' } },
      ],
      'financing_servicing.financing_contract': [
        { id: 'fc-a', title: 'FC A', state: 'funded', values: { purchase_cost: '60000.00', agreed_profit: null, sale_price: '60000.00', currency: 'SAR', value_date: '2026-02-01' }, links: { contract_facility: 'fac-a' } },
        { id: 'fc-b', title: 'FC B', state: 'funded', values: { purchase_cost: '55000.00', agreed_profit: null, sale_price: '55000.00', currency: 'SAR', value_date: '2026-02-05' }, links: { contract_facility: 'fac-b' } },
        { id: 'fc-r', title: 'FC R', state: 'funded', values: { purchase_cost: '40000.00', agreed_profit: null, sale_price: '40000.00', currency: 'SAR', value_date: '2026-02-05' }, links: { contract_facility: 'fac-r' } },
        { id: 'fc-x', title: 'FC X', state: 'funded', values: { purchase_cost: '90000.00', agreed_profit: null, sale_price: '90000.00', currency: 'SAR', value_date: '2026-02-05' }, links: { contract_facility: 'fac-x' } },
      ],
      'financing_servicing.receipt': [],
      'financing_servicing.allocation': [],
    },
    { 'org-a': 'Najd Parent', 'org-b': 'Najd Logistics', 'org-removed': 'Old Affiliate', 'org-other': 'Unrelated Co' },
  )

  const measured = exposureChecks.measure(view, {
    id: 'chk-1',
    values: { as_of: '2026-03-01' },
    links: { borrower_limit: 'lim-grp' as never },
  })
  assert.equal(measured.ok, true)
  if (measured.ok) {
    assert.deepEqual(measured.value.values?.assessed_facilities, ['fac-a', 'fac-b'])
    assert.equal(measured.value.values?.outstanding_amount, '115000.00')
    assert.equal(measured.value.values?.headroom, '-15000.00')
    assert.equal(measured.value.values?.outcome, 'over_limit')
  }

  const ambiguous = exposureChecks.measure(view, {
    id: 'chk-2',
    values: { as_of: '2026-03-01' },
    links: { borrower_limit: 'lim-both' as never },
  })
  assert.equal(ambiguous.ok, false)
  if (!ambiguous.ok) assert.equal(ambiguous.reasons?.[0]?.key, 'incomplete_limit')
})
