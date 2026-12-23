/**
 * A cash receipt against a funded financing contract: recorded pending, settled, ingested settled, or reversed.
 * Final settlement closes the contract only when full contractual `sale_price` (`purchase_cost + agreed_profit`) is settled.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, ObjectBinding, Proposed } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { Receipt, type ReceiptState } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import { servicingLedgers, type ServicingLedgers } from '#application/aggregates/financing_servicing/servicing_ledger'

type K = 'financing_servicing.receipt'
const { actions } = suite.financing_servicing.receipt
const invalid = { ok: false, error: 'invalid' } as const

const read = ({ id, values, links }: Proposed<K>, state: string | null | undefined) =>
  Receipt.of({ ...values, ...links, id, state: state as ReceiptState })

class RecordReceipt implements ActionCommand<K, 'record_receipt'> {
  readonly action = actions.record_receipt
  private readonly ledgers: ServicingLedgers

  constructor(ledgers: ServicingLedgers) {
    this.ledgers = ledgers
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    return current ? invalid : this.ledgers.repayable(view)
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.ledgers.recordReceipt(view, proposed, 'pending')
  }
}

class IngestSettledReceipt implements ActionCommand<K, 'ingest_settled_receipt'> {
  readonly action = actions.ingest_settled_receipt
  private readonly ledgers: ServicingLedgers

  constructor(ledgers: ServicingLedgers) {
    this.ledgers = ledgers
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    return current ? invalid : this.ledgers.repayable(view)
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    if (!proposed.values.external_ref?.trim() || !proposed.values.source_system?.trim()) {
      return refuse({
        key: 'receipt_provenance_required',
        label: {
          en: 'Ingested settled receipts must provide external_ref and source_system.',
          ar: 'يلزم ذكر المرجع الخارجي والنظام المصدر في المقبوضات المسوّاة المدرجة خارجياً.',
        },
      })
    }
    return this.ledgers.recordReceipt(view, proposed, 'settled')
  }
}

class SettleReceipt implements ActionCommand<K, 'settle_receipt'> {
  readonly action = actions.settle_receipt
  private readonly ledgers: ServicingLedgers

  constructor(ledgers: ServicingLedgers) {
    this.ledgers = ledgers
  }

  canExecute({ scope }: ActionQuery<K>): Result<void> {
    const closing = this.ledgers.settleReceipt(scope.view, scope.current)
    if (!closing.ok) return closing
    const { effect } = closing.value
    return effect && 'id' in effect && !scope.check(effect).ok ? invalid : { ok: true, value: undefined }
  }

  execute({ proposed, scope: { view, current } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const recorded = current && read(current, current.state)
    const settled = read(proposed, 'settled')
    return recorded && settled?.confirms(recorded) ? this.ledgers.settleReceipt(view, current) : invalid
  }
}

class ReverseReceipt implements ActionCommand<K, 'reverse_receipt'> {
  readonly action = actions.reverse_receipt

  execute({ proposed, scope: { current } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    if (!current || current.state !== 'settled' || !proposed.values.reversal_reason?.trim()) return invalid
    return { ok: true, value: {} }
  }
}

export const receipt = {
  object: suite.financing_servicing.receipt,
  read,
  rules: [amountAboveZero<Receipt>(record => record.receipt_amount)],
  commands: {
    record_receipt: new RecordReceipt(servicingLedgers),
    settle_receipt: new SettleReceipt(servicingLedgers),
    ingest_settled_receipt: new IngestSettledReceipt(servicingLedgers),
    reverse_receipt: new ReverseReceipt(),
  },
} satisfies ObjectBinding<K, Receipt>
