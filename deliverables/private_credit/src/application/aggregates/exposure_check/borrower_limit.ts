/** The most a single borrower or connected obligor group may owe in one currency, from a day. @module */
import type { ObjectBinding, Rule } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { BorrowerLimit } from '#domain/credit_risk'
import { amountAboveZero } from '#domain/rules/amount_above_zero'

const { actions } = suite.credit_risk.borrower_limit

const singleLimitTarget: Rule<BorrowerLimit> = {
  key: 'single_limit_target',
  words: {
    en: 'Specify either a single borrower or an obligor group, not both',
    ar: 'حدِّد مقترضاً واحداً أو مجموعة مقترضين مرتبطة، لا كليهما',
  },
  holds: record => record.hasSingleTarget(),
}

export const borrowerLimit = {
  object: suite.credit_risk.borrower_limit,
  read: proposed => BorrowerLimit.from(proposed),
  rules: [amountAboveZero<BorrowerLimit>(record => record.limit), singleLimitTarget],
  commands: { add_borrower_limit: new StateChange(actions.add_borrower_limit) },
} satisfies ObjectBinding<'credit_risk.borrower_limit', BorrowerLimit>
