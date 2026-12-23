/** A receipt never exceeds what is still owed contractually on its financing contract, counting receipts already recorded. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import { servicingPosition } from '#domain/calculations'
import type { Ledger } from '#domain/financing_servicing'

export const withinOwed: Rule<Readonly<{ line: Ledger; on: string }>> = {
  key: 'excess_receipt',
  words: {
    en: 'This receipt exceeds the remaining contractual amount owed on the financing contract, counting receipts already recorded',
    ar: 'يتجاوز هذا المقبوض المبلغ التعاقدي المتبقي على عقد التمويل، مع احتساب المقبوضات المسجّلة',
  },
  holds: ({ line, on }) => {
    const position = servicingPosition(line, on)
    return position.ok || position.error.code !== 'excess_receipt'
  },
}
