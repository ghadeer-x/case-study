/** A margin is a spread over a benchmark, so it is never below zero. An empty margin is left to the Suite. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import { compareDecimals } from '@a27/ontology-sdk/values'

export const marginNotNegative: Rule<Readonly<{ margin_bps: `${number}` | null | undefined }>> = {
  key: 'negative_margin',
  words: { en: 'A margin cannot be below zero', ar: 'لا يمكن أن يكون الهامش أقل من الصفر' },
  holds: ({ margin_bps }) => margin_bps == null || compareDecimals(margin_bps, '0') >= 0,
}
