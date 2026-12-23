/** Every Private Credit policy. An Action missing from this list has no financial rule of its own. @module */
import type { ActionPolicy } from '@a27/ontology-sdk/rules'
import { releaseAgreement } from '#policies/agreement_release'
import { clearTest, finalizeTest, refinalizeTest, reviewTest } from '#policies/covenant_test'
import { recordExposure } from '#policies/exposure'
import { allocateCommitment } from '#policies/servicing/allocate_commitment'
import { approveContract } from '#policies/servicing/approve_contract'
import { cancelFacility } from '#policies/servicing/cancel_facility'
import { matureFacility } from '#policies/servicing/mature_facility'
import { addObligation, ingestContract, recordAssetTransaction, requestContract } from '#policies/servicing/murabaha'
import { recordFunding } from '#policies/servicing/record_funding'
import { repayFacility } from '#policies/servicing/repay_facility'
import { transferCommitment } from '#policies/servicing/transfer_commitment'

export const creditPolicies: readonly ActionPolicy[] = Object.freeze([
  releaseAgreement, allocateCommitment, transferCommitment, requestContract, ingestContract, addObligation, recordAssetTransaction, approveContract, recordFunding,
  cancelFacility, matureFacility, repayFacility,
  finalizeTest, refinalizeTest, clearTest, reviewTest, recordExposure,
])

export const policyFor = (object: string, action: string) =>
  creditPolicies.find(policy => policy.action.object === object && policy.action.action === action)
