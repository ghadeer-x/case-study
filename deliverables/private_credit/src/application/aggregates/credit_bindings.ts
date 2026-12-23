/** Every Stage 1 object Private Credit binds by its generated object. An object nothing binds accepts no Action. @module */
import type { AnyBinding } from '@a27/ontology-sdk/rules'
import { agreement } from '#application/aggregates/agreement/agreement'
import { agreementParty } from '#application/aggregates/agreement/agreement_party'
import { amendment } from '#application/aggregates/agreement/amendment'
import { covenant } from '#application/aggregates/agreement/covenant'
import { covenantLimit } from '#application/aggregates/agreement/covenant_limit'
import { facility } from '#application/aggregates/agreement/facility'
import { marginStep } from '#application/aggregates/agreement/margin_step'
import { pricingTerm } from '#application/aggregates/agreement/pricing_term'
import { reviewItem } from '#application/aggregates/agreement/review_item'
import { security } from '#application/aggregates/agreement/security'
import { termChange } from '#application/aggregates/agreement/term_change'
import { termEvidence } from '#application/aggregates/agreement/term_evidence'
import { complianceCertificate } from '#application/aggregates/covenant_test/compliance_certificate'
import { covenantTest } from '#application/aggregates/covenant_test/covenant_test'
import { borrowerLimit } from '#application/aggregates/exposure_check/borrower_limit'
import { exposureCheck } from '#application/aggregates/exposure_check/exposure_check'
import { obligorGroup } from '#application/aggregates/exposure_check/obligor_group'
import { obligorGroupMember } from '#application/aggregates/exposure_check/obligor_group_member'
import { allocation } from '#application/aggregates/financing_servicing/allocation'
import { assetTransaction } from '#application/aggregates/financing_servicing/asset_transaction'
import { financingContract } from '#application/aggregates/financing_servicing/financing_contract'
import { obligation } from '#application/aggregates/financing_servicing/obligation'
import { receipt } from '#application/aggregates/financing_servicing/receipt'
import { commitmentTransfer } from '#application/aggregates/lender_commitments/commitment_transfer'
import { lenderCommitment } from '#application/aggregates/lender_commitments/lender_commitment'

export const creditBindings: readonly AnyBinding[] = [
  agreement, agreementParty, facility, pricingTerm, marginStep, covenant, covenantLimit, security, amendment, termChange, termEvidence, reviewItem,
  lenderCommitment, commitmentTransfer,
  financingContract, assetTransaction, obligation, receipt, allocation,
  complianceCertificate, covenantTest,
  obligorGroup, obligorGroupMember, borrowerLimit, exposureCheck,
]
