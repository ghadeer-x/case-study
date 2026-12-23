/** A share can move only on a released, active facility with commitments from at least two lenders. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

/** The commitments a transfer may name, by record. */
export const twoLenders: Rule<ReadonlyMap<string, string>> = {
  key: 'too_few_lenders',
  words: {
    en: 'A transfer needs a facility under a released agreement with commitments from at least two lenders',
    ar: 'يحتاج النقل إلى تسهيل اتفاقيته معتمدة وفيه التزامات من مُقرضَين على الأقل',
  },
  holds: choices => choices.size >= 2,
}
