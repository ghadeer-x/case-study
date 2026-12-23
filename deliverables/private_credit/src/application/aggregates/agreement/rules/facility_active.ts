/** A drawdown is requested only on an active facility. One on a closed facility could never be approved. @module */
import type { Rule, SuiteRecord } from '@a27/ontology-sdk/rules'
import { facilityActive as policyRequirement } from '#policies/servicing/facility_active'

export const facilityActive: Rule<SuiteRecord<'facilities.facility'>> = {
  key: 'facility_not_active',
  words: policyRequirement.refusal,
  holds: facility => facility.state === 'active',
}
