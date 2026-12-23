/** Financing fund: CMA-regulated direct/indirect fund with regulatory_fund_size and term dates. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { Fund } from '#domain/investments'
import { amountAboveZero } from '#domain/rules/amount_above_zero'

type K = 'investments.fund'
const { actions } = suite.investments.fund

class AddFund implements ActionCommand<K, 'add_fund'> {
  readonly action = actions.add_fund
  execute(_request: ActionRequest<K>): Result<ActionOutcome<K>> {
    return { ok: true, value: {} }
  }
}

export const fund = {
  object: suite.investments.fund,
  read: ({ id, values }, state) => Fund.of({ ...values, id, state: state as Fund['state'] }),
  rules: [amountAboveZero<Fund>(record => record.regulatory_size)],
  commands: {
    add_fund: new AddFund(),
    close_fund: new StateChange(actions.close_fund),
  },
} satisfies ObjectBinding<K, Fund>
