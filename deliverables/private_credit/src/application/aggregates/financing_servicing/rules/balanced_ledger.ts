/**
 * Every financing contract move leaves the facility's whole servicing ledger balanced on its value date.
 * Only code could break it, so it names no reason.
 * @module
 */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { ContractOnLedger } from '#application/aggregates/financing_servicing/servicing_ledger'

export const balancedLedger: Rule<ContractOnLedger> = {
  key: 'balanced_ledger',
  words: null,
  holds: ({ proposal, line }) => proposal.fits(line),
}
