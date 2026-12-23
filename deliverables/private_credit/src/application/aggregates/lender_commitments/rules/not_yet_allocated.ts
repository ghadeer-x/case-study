/** A facility is allocated to its lenders once, all together. Later changes move a share by transfer. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { TransferLedger } from '#application/queries/ledgers'

/** `batch` holds the facilities still awaiting the rest of their first allocation in this change. */
export const notYetAllocated: Rule<Readonly<{ line: TransferLedger; batch?: ReadonlySet<string> }>> = {
  key: 'already_allocated',
  words: {
    en: 'This facility already has its lenders. To change who holds it, transfer a share',
    ar: 'لهذا التسهيل مُقرضون بالفعل. لتغيير من يملك الحصص، انقل حصة',
  },
  holds: ({ line, batch }) => !line.commitments.length || !!batch?.has(line.facility),
}
