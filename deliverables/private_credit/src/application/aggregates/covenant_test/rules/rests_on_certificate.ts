/** A result rests on a signed certificate of the same agreement, for a period that ends on or before the test date. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

/** The certificates the test may rest on, and the one it names, if any. */
export const restsOnCertificate: Rule<Readonly<{ certificates: ReadonlyMap<string, string>; named?: string | null }>> = {
  key: 'no_certificate',
  words: {
    en: 'Add a signed compliance certificate for a period that ends on or before the test date',
    ar: 'أضف شهادة التزام موقّعة لفترة تنتهي في تاريخ الاختبار أو قبله',
  },
  holds: ({ certificates, named }) => named === undefined ? certificates.size > 0 : !!named && certificates.has(named),
}
