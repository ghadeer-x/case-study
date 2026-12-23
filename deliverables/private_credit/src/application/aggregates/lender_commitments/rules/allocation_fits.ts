/** The lenders' first shares never add up to more than the committed amount. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { allocationStatus } from '#domain/calculations'

export const allocationFits: Rule<ReturnType<typeof allocationStatus>> = {
  key: 'allocation_too_large',
  words: {
    en: "The lenders' amounts add up to more than the facility's committed amount",
    ar: 'مجموع مبالغ المُقرضين يتجاوز مبلغ الالتزام في التسهيل',
  },
  holds: status => status !== 'over',
}
