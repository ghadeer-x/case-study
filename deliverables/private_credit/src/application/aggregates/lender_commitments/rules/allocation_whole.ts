/** The first allocation is whole: the lenders' shares add up exactly to the committed amount, in one change. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { allocationStatus } from '#domain/calculations'

/** `batching` when more shares of the same allocation are still to come in this change. */
export const allocationWhole: Rule<Readonly<{ status: ReturnType<typeof allocationStatus>; batching: boolean }>> = {
  key: 'allocation_not_whole',
  words: {
    en: "The lenders' amounts must add up exactly to the facility's committed amount. Add all the lenders together",
    ar: 'يجب أن يساوي مجموع مبالغ المُقرضين مبلغ الالتزام في التسهيل تماماً. أضف المُقرضين جميعاً معاً',
  },
  holds: ({ status, batching }) => status !== 'partial' || batching,
}
