/** A repayment is recorded only against a paid-out drawdown with an amount still owed. @module */
import type { Rule } from '@a27/ontology-sdk/rules'

/** The drawdowns a repayment may name, by record. */
export const somethingToRepay: Rule<ReadonlyMap<string, string>> = {
  key: 'nothing_to_repay',
  words: { en: 'No paid-out drawdown has an amount left to repay', ar: 'لا يوجد سحب مصروف بقي عليه مبلغ للسداد' },
  holds: choices => choices.size > 0,
}
