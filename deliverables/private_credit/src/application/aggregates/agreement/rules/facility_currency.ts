/** Every commitment, transfer and repayment is in the facility's currency. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

export const facilityCurrency: Rule<Readonly<{ entry: string | null | undefined; facility: string }>> = {
  key: 'other_currency',
  words: { en: "The currency is not the facility's currency", ar: 'العملة ليست عملة التسهيل' },
  holds: ({ entry, facility }) => entry === facility,
}
