/** A borrower is never also a lender on the same agreement. Withdrawn parties and the corrected row itself do not count. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

/** `opposite` names the other side of the same organization on the same agreement, if it holds one. */
export const borrowerNotLender: Rule<Readonly<{ opposite: boolean }>> = {
  key: 'self_lending',
  words: {
    en: 'The borrower and the lender must be different parties. A company cannot lend to itself',
    ar: 'يجب أن يكون المقترض والمُقرض طرفين مختلفين، فلا يمكن لشركة أن تُقرض نفسها',
  },
  holds: ({ opposite }) => !opposite,
}
