/**
 * Immutable dated valuation & IFRS 9 ECL snapshot for an investment position.
 * Enforces same currency as parent position, non-negative carrying & ECL, and `ecl_allowance <= carrying_amount`.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { Money } from '@a27/ontology-sdk/values'
import { PositionValuation } from '#domain/investments'
import { refuse } from '#domain/refusal'

type K = 'investments.position_valuation'
const { actions } = suite.investments.position_valuation

class RecordValuation implements ActionCommand<K, 'record_valuation'> {
  readonly action = actions.record_valuation

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const position = view.one('investments.investment_position', proposed.links.position)
    if (!position || !position.values.currency) return { ok: false, error: 'invalid' }
    if (proposed.values.currency !== position.values.currency) {
      return refuse({
        key: 'valuation_currency_mismatch',
        label: {
          en: 'Valuation currency must match the investment position currency.',
          ar: 'يلزم أن توافق عملة التقييم عملة المركز الاستثماري.',
        },
      })
    }
    const carrying = Money.of(proposed.values.carrying_amount, proposed.values.currency)
    const ecl = Money.of(proposed.values.ecl_allowance, proposed.values.currency)
    if (!carrying || carrying.isNegative() || !ecl || ecl.isNegative() || ecl.minor > carrying.minor) {
      return refuse({
        key: 'invalid_valuation_ecl',
        label: {
          en: 'Carrying amount and ECL allowance must be non-negative and ECL cannot exceed carrying amount.',
          ar: 'يلزم ألا تكون القيمة الدفترية أو مخصص الخسائر سالبة وألا يتجاوز المخصص القيمة الدفترية.',
        },
      })
    }
    return { ok: true, value: {} }
  }
}

export const positionValuation = {
  object: suite.investments.position_valuation,
  read: ({ id, values, links }) => PositionValuation.of({ ...values, ...links, id }),
  commands: {
    record_valuation: new RecordValuation(),
  },
} satisfies ObjectBinding<K, PositionValuation>
