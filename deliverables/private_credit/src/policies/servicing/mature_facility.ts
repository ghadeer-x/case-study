/** A facility matures on or after the maturity date in force that day, after any amendment. @module */
import { suite } from '@a27/ontology-sdk/suite'
import { changedTermReads } from '#policies/changed_terms'
import { definePolicy } from '#policies/policy'
import { termsReady } from '#policies/servicing/terms_ready'

/** `maturity` is the maturity date in force on `matured_on`, after any amendment. `null` when none is stated. */
export type MaturityFacts = Readonly<{ agreement?: string; matured_on?: string; maturity?: string | null }>

export const matureFacility = definePolicy<MaturityFacts>({
  key: 'servicing.mature_facility', version: 2,
  action: suite.facilities.facility.actions.mature_facility,
  requires: [
    termsReady,
    { key: 'has_maturity_date', label: { en: 'The facility has a maturity date', ar: 'للتسهيل تاريخ استحقاق' },
      refusal: { en: 'The facility has no maturity date to reach', ar: 'ليس للتسهيل تاريخ استحقاق محدد' },
      passes: ({ maturity }: MaturityFacts) => typeof maturity === 'string' },
    { key: 'maturity_reached', label: { en: 'The maturity date has been reached', ar: 'حلّ تاريخ الاستحقاق' },
      refusal: { en: 'The facility cannot mature before its maturity date', ar: 'لا يمكن أن يستحق التسهيل قبل تاريخ استحقاقه' },
      passes: ({ maturity, matured_on }: MaturityFacts) => typeof maturity !== 'string' || !!matured_on && matured_on >= maturity },
  ],
  reads: { ...changedTermReads, 'facilities.agreement': ['state'], 'facilities.facility': ['agreement', 'state', 'maturity_date'] },
})
