/** The facts the complete ledger of one facility is read from. A missing part could hide a reservation or settlement. @module */
import type { Reason } from '@a27/ontology-sdk/rules'
import { changedTermReads } from '#policies/changed_terms'

export const ledgerReads = {
  ...changedTermReads,
  'facilities.facility': ['draw_structure', 'commitment_amount', 'currency'],
  'lender_commitments.lender_commitment': ['commitment_facility', 'effective_date', 'amount', 'currency', 'commitment_lender'],
  'facilities.agreement_party': ['agreement', 'party', 'role', 'beneficiary_type', 'state'],
  'financing_servicing.financing_contract': [
    'contract_facility', 'state', 'purchase_cost', 'agreed_profit', 'sale_price', 'currency', 'value_date', 'maturity_date', 'origin_mode',
  ],
  'financing_servicing.receipt': ['financing_contract', 'state', 'amount', 'currency', 'value_date'],
  'financing_servicing.allocation': ['receipt', 'obligation', 'currency', 'purchase_cost_amount', 'profit_amount', 'fee_amount'],
} as const

/** Why a decision on the ledger refuses when its records are there to read but do not add up. */
export const incompleteLedger = {
  key: 'incomplete_ledger',
  label: { en: 'The servicing records are incomplete or inconsistent.', ar: 'سجلات التمويل والتحصيل ناقصة أو متعارضة.' },
} as const satisfies Reason
