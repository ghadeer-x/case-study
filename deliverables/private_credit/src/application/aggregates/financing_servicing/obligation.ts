/**
 * Structured payment obligations (installments) belonging to a financing contract.
 * Replaces free-text `repayment_schedule` with exact `Money` schedules reconciled against
 * `financing_contract.purchase_cost` and `agreed_profit`.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { Money } from '@a27/ontology-sdk/values'
import { Obligation, type ObligationState } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'
import { addObligation } from '#policies/servicing/murabaha'

type K = 'financing_servicing.obligation'
const { actions } = suite.financing_servicing.obligation
const invalid = { ok: false, error: 'invalid' } as const

class AddObligation implements ActionCommand<K, 'add_obligation'> {
  readonly action = actions.add_obligation
  readonly policy = addObligation
  readonly derives = true

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const contract = view.one('financing_servicing.financing_contract', proposed.links.financing_contract)
    if (!contract || !contract.values.currency || !contract.values.purchase_cost) return invalid
    if (proposed.values.currency !== contract.values.currency) {
      return refuse({
        key: 'obligation_currency_mismatch',
        label: {
          en: 'Obligation currency must match its financing contract currency.',
          ar: 'يلزم أن تطابق عملة الالتزام عملة عقد التمويل.',
        },
      })
    }
    const costDue = Money.of(proposed.values.purchase_cost_due, contract.values.currency)
    const profitDue = Money.of(proposed.values.profit_due, contract.values.currency)
    const feeDue = proposed.values.fee_due != null
      ? Money.of(proposed.values.fee_due, contract.values.currency)
      : Money.zero(contract.values.currency)
    if (!costDue || !profitDue || !feeDue || costDue.isNegative() || profitDue.isNegative() || feeDue.isNegative()) {
      return invalid
    }
    const totalDue = costDue.plus(profitDue).plus(feeDue)
    if (!totalDue.isPositive()) return invalid

    const contractCost = Money.of(contract.values.purchase_cost, contract.values.currency)
    const contractProfit = contract.values.agreed_profit != null
      ? Money.of(contract.values.agreed_profit, contract.values.currency)
      : Money.zero(contract.values.currency)
    if (!contractCost || !contractProfit) return invalid

    // Validate unique sequence and cumulative schedule <= contract purchase_cost & agreed_profit among active obligations.
    let sumCost = costDue.minor
    let sumProfit = profitDue.minor
    for (const existing of view.all('financing_servicing.obligation')) {
      if (existing.links.financing_contract !== contract.id) continue
      if (existing.state !== 'scheduled' && existing.state !== 'settled') continue
      if (existing.values.sequence === proposed.values.sequence) {
        return refuse({
          key: 'duplicate_obligation_sequence',
          label: {
            en: 'An active obligation with this sequence number already exists on the financing contract.',
            ar: 'يوجد التزام نشط بهذا الرقم التسلسلي على عقد التمويل.',
          },
        })
      }
      const c = Money.of(existing.values.purchase_cost_due, contract.values.currency)
      const p = Money.of(existing.values.profit_due, contract.values.currency)
      if (!c || !p) return invalid
      sumCost += c.minor
      sumProfit += p.minor
    }
    if (sumCost > contractCost.minor || sumProfit > contractProfit.minor) {
      return refuse({
        key: 'schedule_mismatch',
        label: {
          en: 'Scheduled obligations cannot exceed the financing contract purchase cost or agreed profit.',
          ar: 'لا يجوز أن يتجاوز مجموع الالتزامات المجدولة تكلفة الشراء أو الربح المتفق عليه في عقد التمويل.',
        },
      })
    }
    return { ok: true, value: { values: { total_due: totalDue.amount } } }
  }
}

export const obligation = {
  object: suite.financing_servicing.obligation,
  read: ({ id, values, links }, state) =>
    Obligation.of({ ...values, ...links, id, state: state as ObligationState }),
  commands: {
    add_obligation: new AddObligation(),
    settle_obligation: new StateChange(actions.settle_obligation),
    waive_obligation: new StateChange(actions.waive_obligation),
    supersede_obligation: new StateChange(actions.supersede_obligation),
  },
} satisfies ObjectBinding<K, Obligation>
