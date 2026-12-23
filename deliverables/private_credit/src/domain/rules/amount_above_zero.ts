/**
 * An amount of money is above zero, with no more decimal places than its currency. An empty amount is left to the Suite.
 * The class reads its money already: a value with more places than its currency is no Money at all.
 * @module
 */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { Money } from '@a27/ontology-sdk/values'

export const amountWords = {
  en: 'Enter an amount above zero with no more decimal places than its currency, such as 1500.50',
  ar: 'أدخل مبلغاً أكبر من الصفر لا تزيد خاناته العشرية على خانات عملته، مثل 1500.50',
} as const

/** The rule for one class, given where that class keeps its money. */
export const amountAboveZero = <C>(money: (record: C) => Money | null): Rule<C> => ({
  key: 'invalid_amount',
  words: amountWords,
  holds: record => {
    const amount = money(record)
    return amount === null || amount.isPositive()
  },
})
