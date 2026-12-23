/**
 * Payment allocation splitting a receipt across an obligation's purchase cost, agreed profit, and fees.
 * Enforces:
 * - Same currency as receipt and obligation, components >= 0, sum > 0.
 * - Total allocations on a receipt <= receipt.amount.
 * - Settled/active allocations against an obligation <= obligation due components.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { Money } from '@a27/ontology-sdk/values'
import { AllocationRecord } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'

type K = 'financing_servicing.allocation'
const { actions } = suite.financing_servicing.allocation
const invalid = { ok: false, error: 'invalid' } as const

class AddAllocation implements ActionCommand<K, 'add_allocation'> {
  readonly action = actions.add_allocation

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const rec = view.one('financing_servicing.receipt', proposed.links.receipt)
    const obl = view.one('financing_servicing.obligation', proposed.links.obligation)
    if (!rec || !obl || rec.state === 'reversed') return invalid
    if (rec.links.financing_contract !== obl.links.financing_contract) {
      return refuse({
        key: 'allocation_contract_mismatch',
        label: {
          en: 'Allocation receipt and obligation must belong to the same financing contract.',
          ar: 'يلزم أن ينتمي المقبوض والالتزام إلى عقد التمويل نفسه.',
        },
      })
    }
    const currency = rec.values.currency
    if (!currency || proposed.values.currency !== currency || obl.values.currency !== currency) {
      return refuse({
        key: 'allocation_currency_mismatch',
        label: {
          en: 'Allocation currency must match its receipt and obligation currency.',
          ar: 'يلزم أن تطابق عملة التخصيص عملة المقبوض والالتزام.',
        },
      })
    }
    const alloc = AllocationRecord.of({ ...proposed.values, ...proposed.links, id: proposed.id })
    if (!alloc) return invalid
    const receiptTotal = Money.of(rec.values.amount, currency)
    const oblCost = Money.of(obl.values.purchase_cost_due, currency)
    const oblProfit = Money.of(obl.values.profit_due, currency)
    const oblFee = obl.values.fee_due != null ? Money.of(obl.values.fee_due, currency) : Money.zero(currency)
    if (!receiptTotal || !oblCost || !oblProfit || !oblFee) return invalid

    // Check total allocations on this receipt <= receipt.amount
    let allocatedOnReceipt = alloc.total.minor
    for (const existing of view.all('financing_servicing.allocation')) {
      if (existing.links.receipt !== rec.id) continue
      const parsed = AllocationRecord.of({ ...existing.values, ...existing.links, id: existing.id })
      if (!parsed) return invalid
      allocatedOnReceipt += parsed.total.minor
    }
    if (allocatedOnReceipt > receiptTotal.minor) {
      return refuse({
        key: 'allocation_exceeds_receipt',
        label: {
          en: 'Total allocations on a receipt cannot exceed the receipt amount.',
          ar: 'لا يجوز أن يتجاوز مجموع التخصيصات مبلغ المقبوض.',
        },
      })
    }

    // Check cumulative allocations against this obligation (excluding reversed receipts) <= obligation due components
    let oblCostAlloc = Money.of(alloc.purchase_cost_amount, currency)!.minor
    let oblProfitAlloc = Money.of(alloc.profit_amount, currency)!.minor
    let oblFeeAlloc = alloc.fee_amount != null ? Money.of(alloc.fee_amount, currency)!.minor : 0n
    for (const existing of view.all('financing_servicing.allocation')) {
      if (existing.links.obligation !== obl.id) continue
      const parentReceipt = view.one('financing_servicing.receipt', existing.links.receipt)
      if (parentReceipt?.state === 'reversed') continue
      const c = Money.of(existing.values.purchase_cost_amount, currency)
      const p = Money.of(existing.values.profit_amount, currency)
      const f = existing.values.fee_amount != null ? Money.of(existing.values.fee_amount, currency) : Money.zero(currency)
      if (!c || !p || !f) return invalid
      oblCostAlloc += c.minor
      oblProfitAlloc += p.minor
      oblFeeAlloc += f.minor
    }
    if (oblCostAlloc > oblCost.minor || oblProfitAlloc > oblProfit.minor || oblFeeAlloc > oblFee.minor) {
      return refuse({
        key: 'allocation_exceeds_obligation',
        label: {
          en: 'Allocations against an obligation cannot exceed its purchase cost, profit, or fee components due.',
          ar: 'لا يجوز أن تتجاوز التخصيصات على الالتزام المبالغ المستحقة لتكلفة الشراء أو الربح أو الرسوم.',
        },
      })
    }
    return { ok: true, value: {} }
  }
}

export const allocation = {
  object: suite.financing_servicing.allocation,
  read: ({ id, values, links }) => AllocationRecord.of({ ...values, ...links, id }),
  commands: {
    add_allocation: new AddAllocation(),
  },
} satisfies ObjectBinding<K, AllocationRecord>
