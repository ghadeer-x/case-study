/** A facility is marked repaid only with released terms and no open financing contract. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { noOpenDrawdowns, type FacilityCloseFacts } from '#policies/servicing/no_open_drawdowns'
import { termsReady } from '#policies/servicing/terms_ready'

export const repayFacility = definePolicy<FacilityCloseFacts>({
  key: 'servicing.mark_facility_repaid', version: 2,
  action: suite.facilities.facility.actions.mark_facility_repaid,
  requires: [termsReady, noOpenDrawdowns],
  reads: {
    'facilities.agreement': ['state'],
    'facilities.facility': ['agreement', 'state'],
    'financing_servicing.financing_contract': ['contract_facility', 'state'],
  },
})
