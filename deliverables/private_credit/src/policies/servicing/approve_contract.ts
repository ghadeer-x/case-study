/**
 * Approval reserves purchase cost capacity on the value date and verifies independent approval
 * BEFORE Murabaha asset trade execution. Also enforces CMA direct-financing corporate eligibility.
 * @module
 */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'
import { facilityActive } from '#policies/servicing/facility_active'
import { corporateDirectBeneficiary, currentResolution, independentApproval } from '#policies/servicing/murabaha'
import { termsReady } from '#policies/servicing/terms_ready'
import { windowReads, withinPeriod, type ContractFacts } from '#policies/servicing/within_period'

export const approveContract = definePolicy<ContractFacts>({
  key: 'servicing.approve_contract', version: 5,
  action: suite.financing_servicing.financing_contract.actions.approve_contract,
  regulatory: {
    authority: 'CMA',
    article_ref: 'CMA Feb 2026 Direct Financing Funds — Governance & Beneficiary Eligibility',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  requires: [
    termsReady,
    facilityActive,
    {
      key: 'has_capacity',
      label: { en: 'Sufficient funds are available', ar: 'المبلغ المتاح يكفي للتمويل' },
      rationale: {
        en: 'Approval reserves purchase cost capacity before funding. Counting that reservation prevents two requests from using the same funds.',
        ar: 'عند اعتماد الطلب، تُحجز تكلفة الشراء قبل الصرف، مما يمنع استخدام الرصيد نفسه لتمويل طلبين.',
      },
      refusal: { en: 'The facility does not have this amount available on the value date', ar: 'المبلغ غير متاح في التسهيل في تاريخ القيمة' },
      passes: ({ line, proposal }) => proposal.fits(line),
    },
    withinPeriod,
    currentResolution,
    independentApproval,
    corporateDirectBeneficiary,
  ],
  calculates: { en: 'Approved agreement revision', ar: 'نسخة الاتفاقية المعتمدة' },
  reads: windowReads,
})
