/** The committed amount on the first day can be worked out from the signed terms and every change since. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { TransferLedger } from '#application/queries/ledgers'

export const commitmentKnown: Rule<Readonly<{ line: TransferLedger; day: string }>> = {
  key: 'commitment_unknown',
  words: {
    en: "The facility's committed amount on that day cannot be worked out from the signed terms",
    ar: 'لا يمكن تحديد مبلغ الالتزام في التسهيل في ذلك اليوم من الشروط الموقّعة',
  },
  holds: ({ line, day }) => line.capacityFrom(day) !== undefined,
}
