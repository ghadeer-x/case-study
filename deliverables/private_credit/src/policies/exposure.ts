/** Measuring a borrower against its limit. Every result is calculated from the complete ledger. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { ledgerReads } from '#policies/servicing/ledger_reads'

export const recordExposure = definePolicy<never>({
  key: 'risk.measure_exposure', version: 5,
  action: suite.credit_risk.exposure_check.actions.measure_exposure,
  requires: [],
  calculates: { en: 'Borrower or obligor-group exposure', ar: 'انكشاف المقترض أو مجموعة المقترضين' },
  reads: {
    ...ledgerReads,
    'facilities.agreement_party': ['agreement', 'party', 'role', 'state'],
    'credit_risk.borrower_limit': ['borrower', 'obligor_group', 'currency', 'limit_amount', 'effective_date', 'end_date'],
    'credit_risk.obligor_group': ['group_name'],
    'credit_risk.obligor_group_member': ['obligor_group', 'organization', 'state'],
  },
})
