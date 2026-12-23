/** Each credit policy on plain facts. The same rules run unchanged wherever the records are kept. @module */
import { test } from 'node:test'
import { unmet } from '#policies/policy'
import { creditPolicies } from '#policies/catalog'
import { releaseAgreement, type AgreementFacts } from '#policies/agreement_release'
import { clearTest, reviewTest } from '#policies/covenant_test'
import { allocateCommitment } from '#policies/servicing/allocate_commitment'
import { approveContract } from '#policies/servicing/approve_contract'
import { cancelFacility } from '#policies/servicing/cancel_facility'
import { matureFacility } from '#policies/servicing/mature_facility'
import { recordFunding } from '#policies/servicing/record_funding'
import { repayFacility } from '#policies/servicing/repay_facility'
import { transferCommitment } from '#policies/servicing/transfer_commitment'
import { Approval } from '#tests/harness/approval'
import { FinancingContract, type FinancingContractState } from '#domain/financing_servicing'

/** A whole financing contract from a ledger row. */
const contract = (row: { id: string; state: string; purchase_cost: string; currency: string; value_date: string; contract_facility: string }) =>
  FinancingContract.of({ title: 'Contract', ...row, state: row.state as FinancingContractState })!

test('an agreement is released only on verified pricing from its signed revision', () => {
  // Given a correction tied to the signed revision, with parties, pricing and reviewed evidence
  const parties = [
    { agreement: 'A', party: 'beneficiary', role: 'beneficiary' },
    { agreement: 'A', party: 'financier', role: 'financier' },
  ]
  const evidence = { id: 'E', agreement: 'A', subject: 'P', document_revision: 'rev2', field: 'margin_bps', value: '310',
    quote: 'Margin: 310 bps', page: 1, start_offset: 0, end_offset: 15 }
  const review = { agreement: 'A', subject: 'P', evidence: 'E', field: 'margin_bps', state: 'closed', decision: 'correct',
    decided_value: '310', reviewer: 'credit_reviewer', reason: 'Signed schedule' }
  const term = { id: 'P', agreement: 'A', rate_type: 'interest' as const, margin_bps: '310', benchmark: 'SAIBOR' }
  const facts: AgreementFacts = { agreement: { id: 'A', document_revision: 'rev2' }, parties, evidence: [evidence], reviews: [review], facilities: [], pricing: [term], changedMargins: [] }
  const decide = (changes: Partial<AgreementFacts> = {}) => unmet(releaseAgreement, { ...facts, ...changes })
  // When parties, evidence, outstanding work or terms differ
  // Then the unmet requirements are named, and missing facts meet none
  Approval.verify(import.meta.url, 'release', {
    ready: decide(), noData: unmet(releaseAgreement, undefined),
    missingParties: decide({ parties: [] }),
    onlyBorrower: decide({ parties: [{ agreement: 'A', party: 'beneficiary', role: 'beneficiary' }] }),
    selfLending: decide({ parties: [{ agreement: 'A', party: 'same', role: 'beneficiary' }, { agreement: 'A', party: 'same', role: 'financier' }] }),
    foreign: decide({ evidence: [{ ...evidence, agreement: 'B' }] }),
    reviewOfOtherPrice: decide({ reviews: [{ ...review, subject: 'P2' }] }),
    evidenceOfOtherPrice: decide({ evidence: [{ ...evidence, subject: 'P2' }] }),
    old: decide({ evidence: [{ ...evidence, document_revision: 'rev1' }] }),
    open: decide({ reviews: [review, { ...review, state: 'open' }] }),
    missingReason: decide({ reviews: [{ ...review, reason: '' }] }),
    missingPricing: decide({ pricing: [] }),
    mismatch: decide({ pricing: [{ ...term, margin_bps: '999' }] }),
    noRate: decide({ pricing: [{ ...term, benchmark: null }], facilities: [{ id: 'one', agreement: 'A' }] }),
    ratePerFacility: decide({ pricing: [{ ...term, benchmark: null }], facilities: [{ id: 'one', agreement: 'A', benchmark: 'SOFR' }, { id: 'two', agreement: 'A', benchmark: 'SAIBOR' }] }),
    oneWithoutRate: decide({ pricing: [{ ...term, benchmark: null }], facilities: [{ id: 'one', agreement: 'A', benchmark: 'SOFR' }, { id: 'two', agreement: 'A' }] }),
    rateTwice: decide({ facilities: [{ id: 'one', agreement: 'A', benchmark: 'SOFR' }] }),
  })
})

test('approval needs released terms, an active facility, available funds and an open period. Funding checks them again', () => {
  // Given SAR 80 available on an active SAR 100 facility, inside a one-day period
  const currency = 'SAR', facility = 'line', day = '2026-02-14'
  const draw = { contract_facility: facility, currency, value_date: day }
  const requested = { ...draw, id: 'new', purchase_cost: '80', state: 'requested' }
  const line = {
    facility, currency, capacity: '100', revolving: false, receipts: [],
    commitments: [{ id: 'c', lender: 'a', commitment_facility: facility, amount: '100', currency, effective_date: '2026-01-01' }],
    contracts: [{ ...draw, id: 'reserved', purchase_cost: '20', state: 'approved' }, requested],
  }
  const facts = {
    agreement: 'ready', facility: 'active', line,
    proposal: contract({ ...requested, state: 'approved' }),
    assetTransactions: [],
    beneficiaryTypes: ['corporate'],
    period: { utilisation_date: day, maturity_date: day },
  }
  const paying = {
    ...facts,
    line: { ...line, contracts: [line.contracts[0], facts.proposal] },
    proposal: contract({ ...requested, state: 'funded' }),
  }
  const over = { ...requested, purchase_cost: '80.01' }
  // When one fact changes at a time
  // Then only the affected requirement is unmet, and unreadable dates never open the period
  Approval.verify(import.meta.url, 'drawdown', {
    approve: unmet(approveContract, facts), fund: unmet(recordFunding, paying),
    inReview: unmet(approveContract, { ...facts, agreement: 'in_review' }),
    cancelled: unmet(approveContract, { ...facts, facility: 'cancelled' }),
    maturedBeforeFunding: unmet(recordFunding, { ...paying, facility: 'matured' }),
    over: unmet(approveContract, { ...facts, line: { ...line, contracts: [line.contracts[0], over] }, proposal: contract({ ...over, state: 'approved' }) }),
    afterMaturity: unmet(approveContract, { ...facts, period: { maturity_date: '2026-02-13' } }),
    openEnds: unmet(approveContract, { ...facts, period: {} }),
    unreadablePeriod: unmet(approveContract, { ...facts, period: undefined }),
    expiredBeforeFunding: unmet(recordFunding, { ...paying, period: { maturity_date: '2026-02-13' } }),
    reopenedBeforeFunding: unmet(recordFunding, { ...paying, agreement: 'in_review' }),
    individualBeneficiary: unmet(approveContract, { ...facts, beneficiaryTypes: ['individual'] }),
    noData: unmet(approveContract, undefined),
  })
})

test('allocation, transfer and facility closure check agreement and facility state, and a covenant test closes only on final terms', () => {
  const states = ['ready', 'in_review', undefined]
  const results = [{ provisional: false, outcome: 'compliant' }, { provisional: false, outcome: 'exception' },
    { provisional: true, outcome: 'compliant' }, {}]
  Approval.verify(import.meta.url, 'states', {
    allocate: states.map(agreement => unmet(allocateCommitment, { agreement, facility: 'active', namedLender: true })),
    allocateCancelled: unmet(allocateCommitment, { agreement: 'ready', facility: 'cancelled', namedLender: true }),
    allocateOutsider: unmet(allocateCommitment, { agreement: 'ready', facility: 'active', namedLender: false }),
    transfer: states.map(agreement => unmet(transferCommitment, { agreement, facility: 'active' })),
    transferMatured: unmet(transferCommitment, { agreement: 'ready', facility: 'matured' }),
    cancel: {
      ready: unmet(cancelFacility, { agreement: 'ready', openDrawdowns: 0 }),
      openDraw: unmet(cancelFacility, { agreement: 'ready', openDrawdowns: 1 }),
      inReview: unmet(cancelFacility, { agreement: 'in_review', openDrawdowns: 0 }),
    },
    mature: {
      onMaturity: unmet(matureFacility, { agreement: 'ready', maturity: '2027-12-01', matured_on: '2027-12-01' }),
      early: unmet(matureFacility, { agreement: 'ready', maturity: '2027-12-01', matured_on: '2027-11-30' }),
      noMaturityDate: unmet(matureFacility, { agreement: 'ready', maturity: null, matured_on: '2027-12-01' }),
      inReview: unmet(matureFacility, { agreement: 'in_review', maturity: '2027-12-01', matured_on: '2027-12-01' }),
    },
    repay: {
      ready: unmet(repayFacility, { agreement: 'ready', openDrawdowns: 0 }),
      openDraw: unmet(repayFacility, { agreement: 'ready', openDrawdowns: 2 }),
      inReview: unmet(repayFacility, { agreement: 'in_review', openDrawdowns: 0 }),
    },
    clear: results.map(result => unmet(clearTest, result)), review: results.map(result => unmet(reviewTest, result)),
  })
})

test('the catalog lists every policy once, with both languages and its version', () => {
  Approval.verify(import.meta.url, 'catalog', creditPolicies.map(({ key, version, action, requires }) => ({
    policy: key + ' v' + version, action: action.object + '.' + action.action, requires: requires.map(item => item.key),
    derives: action.derives.length ? action.derives : undefined,
    translated: requires.every(item => item.label.en && item.label.ar && (!item.rationale || item.rationale.en && item.rationale.ar)),
  })))
})
