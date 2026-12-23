/** Evidence pages count from one, and a confidence from zero. Its offsets are checked with the passage. (terms.ts) @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { TermEvidence } from '#domain/facilities'

export const evidenceLocation: Rule<TermEvidence> = {
  key: 'invalid_location',
  words: { en: 'The page counts from 1 and the confidence from 0', ar: 'تبدأ أرقام الصفحات من 1 وتبدأ درجة الثقة من 0' },
  holds: ({ page, confidence }) => (page == null || page >= 1) && (confidence == null || confidence >= 0),
}
