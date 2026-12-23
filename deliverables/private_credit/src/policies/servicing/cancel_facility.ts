/** A facility is cancelled only with released terms and no open financing contract. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { noOpenDrawdowns, type FacilityCloseFacts } from '#policies/servicing/no_open_drawdowns'
import { termsReady } from '#policies/servicing/terms_ready'

export const cancelFacility = definePolicy<FacilityCloseFacts>({
  key: 'servicing.cancel_facility', version: 2,
  action: suite.facilities.facility.actions.cancel_facility,
  requires: [termsReady, noOpenDrawdowns],
  reads: {
    'facilities.agreement': ['state'],
    'facilities.facility': ['agreement', 'state'],
    'financing_servicing.financing_contract': ['contract_facility', 'state'],
  },
})
