/** A transfer of a lender's share, under a released agreement on an active facility. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { unreleasedReasons } from '#policies/reasons'
import { facilityActive } from '#policies/servicing/facility_active'
import type { AgreementState } from '#policies/servicing/terms_ready'

export const transferCommitment = definePolicy<AgreementState>({
  key: 'servicing.transfer_commitment', version: 2,
  action: suite.lender_commitments.commitment_transfer.actions.transfer_commitment,
  requires: [{ key: 'transfer_ready', refusal: unreleasedReasons.under_review, passes: ({ agreement }) => agreement === 'ready',
    label: { en: 'The agreement for the source commitment is ready', ar: 'اتفاقية الالتزام المنقول منه جاهزة' } }, facilityActive],
  reads: { 'facilities.agreement': ['state'], 'facilities.facility': ['agreement', 'state'],
    'lender_commitments.lender_commitment': ['commitment_facility'],
    'lender_commitments.commitment_transfer': ['source_commitment'] },
})
