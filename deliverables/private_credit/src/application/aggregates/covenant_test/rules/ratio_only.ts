/** Only a ratio can be read from a certificate and compared with a limit today. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import { isAmountMetric } from '#domain/contract'

/** The tested covenant's metric. */
export const ratioOnly: Rule<string> = {
  key: 'ratio_only',
  words: {
    en: 'Only ratio covenants can be tested for now. This covenant is an amount',
    ar: 'لا يمكن حالياً اختبار إلا التعهدات القائمة على نسبة، وهذا التعهد مبلغ',
  },
  holds: metric => !isAmountMetric(metric),
}
