/** A final result still matches the terms in force: the same limit and the same outcome. Otherwise finalize it again. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

export const termsUnchanged: Rule<boolean> = {
  key: 'terms_changed',
  words: {
    en: 'The terms or the certificate changed after this result. Finalize it again',
    ar: 'تغيّرت الشروط أو الشهادة بعد هذه النتيجة. أعد اعتماد النتيجة',
  },
  holds: matches => matches,
}
