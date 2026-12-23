/** A transfer is covered on its day, and a backdated one leaves every later transfer funded. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import { effectiveShares, type SharesInput } from '#domain/calculations'

export const transferCovered: Rule<SharesInput> = {
  key: 'transfer_not_covered',
  words: {
    en: 'The source lender does not hold this amount in the same facility on that date',
    ar: 'لا يملك المُقرض الناقل هذا المبلغ في التسهيل نفسه في ذلك التاريخ',
  },
  holds: shares => effectiveShares(shares).ok,
}
