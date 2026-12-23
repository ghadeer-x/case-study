/** Outstanding principal is what is still owed, so it is never below zero. Headroom may be. Only code could break it. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import { compareDecimals } from '@a27/ontology-sdk/values'
import type { ExposureCheck } from '#domain/credit_risk'

export const outstandingNotNegative: Rule<ExposureCheck> = {
  key: 'outstanding_not_negative',
  words: null,
  holds: ({ outstanding_amount }) => outstanding_amount == null || compareDecimals(outstanding_amount, '0') >= 0,
}
