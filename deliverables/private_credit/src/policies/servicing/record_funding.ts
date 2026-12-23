/** Funding pays an approved contract after its Murabaha asset transaction is documented, inside the funding window. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { facilityActive } from '#policies/servicing/facility_active'
import { approvedRevision, currentResolution, documentedTrade } from '#policies/servicing/murabaha'
import { termsReady } from '#policies/servicing/terms_ready'
import { windowReads, withinPeriod, type ContractFacts } from '#policies/servicing/within_period'

export const recordFunding = definePolicy<ContractFacts>({
  key: 'servicing.record_funding', version: 5,
  action: suite.financing_servicing.financing_contract.actions.record_funding,
  regulatory: {
    authority: 'ShariahCommittee',
    article_ref: 'Murabaha Pre-Funding Trade Verification (DEMO-MUR-01)',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  requires: [termsReady, facilityActive, withinPeriod, currentResolution, documentedTrade, approvedRevision],
  reads: windowReads,
})
