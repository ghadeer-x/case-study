/** The first allocation of a facility to its lenders, under a released agreement. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { unreleasedReasons } from '#policies/reasons'
import { facilityActive } from '#policies/servicing/facility_active'
import type { AgreementState } from '#policies/servicing/terms_ready'

/** `namedLender`: the commitment's lender party holds the lender role, not withdrawn, on the facility's agreement. */
export type CommitmentFacts = AgreementState & Readonly<{ namedLender: boolean }>

export const allocateCommitment = definePolicy<CommitmentFacts>({
  key: 'servicing.allocate_commitment', version: 3,
  action: suite.lender_commitments.lender_commitment.actions.add_commitment,
  requires: [{ key: 'allocation_ready', label: { en: 'The facility agreement is ready', ar: 'اتفاقية التسهيلات جاهزة' },
    refusal: unreleasedReasons.under_review, passes: ({ agreement }) => agreement === 'ready' }, facilityActive,
  { key: 'named_lender', label: { en: 'The lender is a party to the agreement', ar: 'المقرض طرف في الاتفاقية' },
    refusal: {
      en: "The lender must be named as a lender on the facility's agreement",
      ar: 'يجب أن يكون المقرض مسجّلاً بصفة مقرض في اتفاقية التسهيل',
    },
    passes: ({ namedLender }: CommitmentFacts) => namedLender }],
  reads: { 'facilities.agreement': ['state'], 'facilities.facility': ['agreement', 'state'],
    'facilities.agreement_party': ['agreement', 'party', 'role', 'state'],
    'lender_commitments.lender_commitment': ['commitment_facility', 'commitment_lender'] },
})
