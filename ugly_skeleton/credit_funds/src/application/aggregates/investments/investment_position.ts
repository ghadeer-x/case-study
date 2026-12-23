/** Investment position held by a portfolio (direct or indirect via portfolio acquisition). @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { InvestmentPosition } from '#domain/investments'
import { refuse } from '#domain/refusal'

type K = 'investments.investment_position'
const { actions } = suite.investments.investment_position

class AddPosition implements ActionCommand<K, 'add_position'> {
  readonly action = actions.add_position
  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const port = view.one('investments.portfolio', proposed.links.portfolio)
    if (!port) return { ok: false, error: 'invalid' }
    if (proposed.values.acquisition_mode === 'indirect') {
      const acq = view.one('investments.portfolio_acquisition', proposed.links.acquisition)
      if (!acq || acq.links.portfolio !== port.id) {
        return refuse({
          key: 'indirect_position_requires_acquisition',
          label: {
            en: 'An indirect investment position must reference a portfolio acquisition in the same portfolio.',
            ar: 'يلزم ربط المركز الاستثماري غير المباشر بصفقة استحواذ ضمن المحفظة نفسها.',
          },
        })
      }
    }
    return { ok: true, value: {} }
  }
}

export const investmentPosition = {
  object: suite.investments.investment_position,
  read: ({ id, values, links }, state) =>
    InvestmentPosition.of({ ...values, ...links, id, state: state as InvestmentPosition['state'] }),
  commands: {
    add_position: new AddPosition(),
    exit_position: new StateChange(actions.exit_position),
  },
} satisfies ObjectBinding<K, InvestmentPosition>
