/** The reported ratio is a plain number that can be compared with the limit. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

/** The outcome of comparing the ratio with the limit. Nothing when the ratio cannot be read. */
export const readableRatio: Rule<string | undefined> = {
  key: 'unreadable_ratio',
  words: { en: 'Enter the ratio as a plain number, such as 3.75', ar: 'أدخل النسبة رقماً عادياً، مثل 3.75' },
  holds: outcome => outcome !== undefined,
}
