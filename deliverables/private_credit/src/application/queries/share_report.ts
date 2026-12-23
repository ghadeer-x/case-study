/** The dated lender shares a screen can show for commitments, and the columns it calculates. @module */
import type { ReportContract } from '@a27/ontology-sdk/rules'

export const lenderShares = {
  key: 'servicing.effective_shares', module: 'credit_operations', object: 'lender_commitments.lender_commitment',
  columns: { facility: 'commitment_facility.facility_name', lender: 'commitment_lender.party.display_name', amount: 'amount', currency: 'currency' },
} as const satisfies ReportContract

export const creditReportContracts: readonly ReportContract[] = Object.freeze([lenderShares])
