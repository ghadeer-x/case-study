/** A repayment never comes before the money was paid out. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

export const afterDrawdown: Rule<Readonly<{ repaid: string; drawn: string }>> = {
  key: 'before_drawdown',
  words: { en: 'The repayment date is before the money was paid out', ar: 'تاريخ السداد يسبق صرف المبلغ' },
  holds: ({ repaid, drawn }) => repaid >= drawn,
}
