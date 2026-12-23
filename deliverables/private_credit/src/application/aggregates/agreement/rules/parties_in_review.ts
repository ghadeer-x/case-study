/** A party already named changes only while its agreement is in review. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

/** The state of the party's agreement. Nothing when it cannot be read. */
export const partiesInReview: Rule<string | undefined> = {
  key: 'agreement_released',
  words: {
    en: 'The agreement has been released. Reopen its review to change its parties',
    ar: 'اعتُمدت الاتفاقية. أعد فتح مراجعتها لتعديل أطرافها',
  },
  holds: state => state === undefined ? undefined : state === 'in_review',
}
