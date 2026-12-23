/** A compliant or exception result rests on a certificate, the ratio it reports and where it reports it. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const resultNeedsEvidence: Rule<Change<'covenant_monitoring.covenant_test'>> = {
  key: 'result_needs_evidence',
  words: {
    en: 'A result needs the certificate, the reported ratio and where the certificate states it',
    ar: 'تحتاج النتيجة إلى الشهادة والنسبة الواردة فيها وموضعها في الشهادة',
  },
  holds: ({ proposed: { values, links } }) => values.outcome !== 'compliant' && values.outcome !== 'exception' ||
    !!links.certificate && values.observed_ratio != null && values.locator != null,
}
