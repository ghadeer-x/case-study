/** Each credit class reads a checked record, and its binding's named rules name the one the record breaks. @module */
import { test } from 'node:test'
import type { Rule } from '@a27/ontology-sdk/rules'
import { commitmentTransfer } from '#application/aggregates/lender_commitments/commitment_transfer'
import { facility as facilityBinding } from '#application/aggregates/agreement/facility'
import { covenantLimit } from '#application/aggregates/agreement/covenant_limit'
import { marginStep } from '#application/aggregates/agreement/margin_step'
import { pricingTerm } from '#application/aggregates/agreement/pricing_term'
import { termChange } from '#application/aggregates/agreement/term_change'
import { termEvidence } from '#application/aggregates/agreement/term_evidence'
import { borrowerLimit } from '#application/aggregates/exposure_check/borrower_limit'
import { exposureCheck } from '#application/aggregates/exposure_check/exposure_check'
import { lenderCommitment } from '#application/aggregates/lender_commitments/lender_commitment'
import { BorrowerLimit, ExposureCheck } from '#domain/credit_risk'
import { CovenantLimit, Facility, MarginStep, PricingTerm, TermChange, TermEvidence } from '#domain/facilities'
import { CommitmentTransfer, LenderCommitment } from '#domain/lender_commitments'
import { Approval } from '#tests/harness/approval'

const record = (values: object, links: object = {}) => ({ id: 'r1', values, links })
/** The first named rule the record breaks. */
const broken = <C>(rules: readonly Rule<C>[], checked: C | undefined) => {
  if (checked === undefined) return 'invalid'
  const rule = rules.find(each => each.holds(checked) === false)
  return rule ? rule.words ? rule.key : 'invalid' : 'kept'
}

test('each credit class keeps the rules of its own object, and reads its money as Money', () => {
  // Given records the engine has already checked: amounts, margins, limits and evidence on either side of each rule
  const facility = (commitment_amount: string, currency = 'SAR') =>
    Facility.from(record({ facility_name: 'Line', facility_type: 'term_loan', commitment_amount, currency }), 'active')
  const limit = (threshold: string, currency: string | null) => CovenantLimit.from(record({ threshold, currency, effective_date: '2026-01-01' }))
  const change = (values: object) => TermChange.from(record({ changed_term: 'margin', effective_date: '2026-01-01', ...values }))
  const evidence = (page: number, confidence: number) => TermEvidence.from(record({ field: 'margin_bps', value: '1', confidence,
    document_revision: 'r1', page, start_offset: 0, end_offset: 1, quote: 'x' }))
  // Then each names only the rule its object breaks
  Approval.verify(import.meta.url, 'classes', {
    facility: { commitment: facility('1000.500', 'KWD')?.commitment.toString(), state: facility('1')?.state,
      zero: broken(facilityBinding.rules, facility('0')) },
    borrowerLimit: [
      broken(borrowerLimit.rules, BorrowerLimit.from(record({ currency: 'SAR', limit_amount: '5' }, { borrower: 'org1' }))),
      broken(borrowerLimit.rules, BorrowerLimit.from(record({ currency: 'SAR', limit_amount: '5' }, { obligor_group: 'grp1' }))),
      broken(borrowerLimit.rules, BorrowerLimit.from(record({ currency: 'SAR', limit_amount: '5' }, { borrower: 'org1', obligor_group: 'grp1' }))),
      broken(borrowerLimit.rules, BorrowerLimit.from(record({ currency: 'SAR', limit_amount: '5' }))),
      broken(borrowerLimit.rules, BorrowerLimit.from(record({ currency: 'SAR', limit_amount: '0' }, { borrower: 'org1' }))),
    ],
    exposure: ['0', '-0.01'].map(outstanding_amount =>
      broken(exposureCheck.rules, ExposureCheck.from(record({ outstanding_amount, headroom: '-5' })))),
    margins: ['0', '-1'].flatMap(margin_bps => [broken(pricingTerm.rules, PricingTerm.from(record({ rate_type: 'interest', margin_bps }))),
      broken(marginStep.rules, MarginStep.from(record({ margin_bps, condition: 'Leverage under 2' })))]),
    covenantLimit: { ratio: broken(covenantLimit.rules, limit('4.25', null)), amount: limit('1000.50', 'SAR').amount?.toString(),
      finer: broken(covenantLimit.rules, limit('1000.505', 'SAR')) },
    termChange: { margin: broken(termChange.rules, change({ margin_bps: '-5' })),
      commitment: broken(termChange.rules, change({ changed_term: 'commitment', commitment_amount: '0', currency: 'SAR' })),
      maturity: broken(termChange.rules, change({ changed_term: 'maturity', maturity_date: '2030-01-01' })) },
    evidence: [evidence(1, 0), evidence(0, 90), evidence(1, -1)].map(item => broken(termEvidence.rules, item)),
    commitments: [broken(lenderCommitment.rules, LenderCommitment.from(record({ amount: '10', currency: 'SAR' }))),
      broken(commitmentTransfer.rules, CommitmentTransfer.from(record({ amount: '0', currency: 'SAR' })))],
  })
})
