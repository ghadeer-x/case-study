/** Every lender's first share starts on the same day. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { TransferLedger } from '#application/queries/ledgers'

export const sameStart: Rule<Readonly<{ line: TransferLedger; day: string }>> = {
  key: 'different_start',
  words: { en: "Every lender's share must start on the same day", ar: 'يجب أن تبدأ حصص جميع المُقرضين في اليوم نفسه' },
  holds: ({ line, day }) => line.commitments.every(row => row.effective_date === day),
}
