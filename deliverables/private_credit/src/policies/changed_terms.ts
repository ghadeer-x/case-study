/** The letters that change a margin, a committed amount or a maturity date. A missing one could hide the term in force. @module */
export const changedTermReads = {
  'facilities.amendment': ['agreement', 'letter_date', 'effective_date', 'end_date'],
  'facilities.term_change': ['amendment', 'pricing_term', 'facility', 'changed_term', 'margin_bps', 'commitment_amount', 'currency',
    'maturity_date', 'effective_date', 'end_date'],
} as const
