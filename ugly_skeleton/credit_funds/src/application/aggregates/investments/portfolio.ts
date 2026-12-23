/** Credit portfolio belonging to an active financing fund. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { Portfolio } from '#domain/investments'
import { refuse } from '#domain/refusal'

type K = 'investments.portfolio'
const { actions } = suite.investments.portfolio

class AddPortfolio implements ActionCommand<K, 'add_portfolio'> {
  readonly action = actions.add_portfolio
  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const parent = view.one('investments.fund', proposed.links.fund)
    if (!parent || parent.state !== 'active') {
      return refuse({
        key: 'fund_not_active',
        label: {
          en: 'Portfolios can only be added to an active financing fund.',
          ar: 'لا يجوز إضافة محفظة إلا إلى صندوق تمويل نشط.',
        },
      })
    }
    return { ok: true, value: {} }
  }
}

export const portfolio = {
  object: suite.investments.portfolio,
  read: ({ id, values, links }) => Portfolio.of({ ...values, ...links, id }),
  commands: {
    add_portfolio: new AddPortfolio(),
  },
} satisfies ObjectBinding<K, Portfolio>
