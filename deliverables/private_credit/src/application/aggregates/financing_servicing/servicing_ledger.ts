/**
 * Financing servicing aggregate: rooted at `financing_contract` with its Murabaha `asset_transaction`,
 * scheduled `obligation`, cash `receipt`, and component `allocation` records.
 * Holds no state; reads the caller's view per call.
 * @module
 */
import type { ActionOutcome, AggregateRoot, LinkedChange, ObjectView, Proposed, Refused, RuleScope, SuiteRecord } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { Money, type RecordId } from '@a27/ontology-sdk/values'
import { servicingPosition, settlement } from '#domain/calculations'
import { AssetTransaction, FinancingContract, Receipt, type FinancingContractState, type Ledger } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'
import { amountWords } from '#domain/rules/amount_above_zero'
import { hiddenTerms, unreadable } from '#policies/hidden_terms'
import { decide, type CreditPolicy } from '#policies/policy'
import { incompleteLedger, ledgerReads } from '#policies/servicing/ledger_reads'
import type { ContractFacts } from '#policies/servicing/within_period'
import { fundingPeriod } from '#application/queries/ledgers'
import { repayableContracts } from '#application/queries/repayable'
import { FacilityLifecycle } from '#application/aggregates/agreement/facility_lifecycle'
import { facilityCurrency } from '#application/aggregates/agreement/rules/facility_currency'
import { afterDrawdown } from '#application/aggregates/financing_servicing/rules/after_drawdown'
import { balancedLedger } from '#application/aggregates/financing_servicing/rules/balanced_ledger'
import { somethingToRepay } from '#application/aggregates/financing_servicing/rules/something_to_repay'
import { withinOwed } from '#application/aggregates/financing_servicing/rules/within_owed'

const invalid = { ok: false, error: 'invalid' } as const
const done = { ok: true, value: undefined } as const
const unchanged = { ok: true, value: {} } as const

/** A financing contract as proposed, beside its facility's complete servicing ledger. */
export type ContractOnLedger = Readonly<{ ledger: FacilityLifecycle; line: Ledger; proposal: FinancingContract }>

/** The words for a refusal of the ledger arithmetic. Any other code means the recorded servicing does not add up. */
export function ledgerRefusal(code: string): Refused {
  if (code === 'excess_receipt') return refuse(withinOwed)
  if (code === 'currency_mismatch') return refuse(facilityCurrency)
  if (code === 'invalid_amount') return refuse({ key: 'invalid_amount', label: amountWords })
  return refuse(incompleteLedger)
}

/** A funded financing contract with its facility's ledger, found through the contract on record. */
function funded(view: ObjectView, id: RecordId<'financing_servicing.financing_contract'> | null | undefined) {
  const contract = view.one('financing_servicing.financing_contract', id)
  const facilityId = contract?.state === 'funded' ? contract.links.contract_facility : undefined
  const line = facilityId ? FacilityLifecycle.of(view, facilityId)?.servicing() : undefined
  const row = line?.contracts.find(item => item.id === id)
  if (line && row) return { line, contract: row }
}

export class ServicingLedgers {
  facility(view: ObjectView, id: RecordId<'facilities.facility'> | null | undefined): FacilityLifecycle | undefined {
    return FacilityLifecycle.of(view, id)
  }

  readonly contracts: AggregateRoot<'financing_servicing.financing_contract', ContractOnLedger> = {
    load: ({ proposed, state, scope }) => this.contract(scope.view, proposed.id || undefined, state, proposed),
    rules: [balancedLedger],
  }

  contract(
    view: ObjectView,
    id: string | undefined,
    state: string,
    { values, links }: Pick<Proposed<'financing_servicing.financing_contract'>, 'values' | 'links'>,
  ): ContractOnLedger | undefined {
    const ledger = FacilityLifecycle.of(view, links.contract_facility)
    const line = ledger?.servicing()
    const proposal = line && FinancingContract.of({
      ...values, id, state: state as FinancingContractState, contract_facility: line.facility,
    })
    if (ledger && line && proposal) return { ledger, line, proposal }
  }

  /** Approval and funding meet their policy: released terms, active facility, capacity, window, Shariah, and eligibility checks. */
  decideContract(
    policy: CreditPolicy<ContractFacts>,
    { view, current, actor, human }: RuleScope<'financing_servicing.financing_contract'>,
    state: string,
  ): Result<void> {
    if (!view.covers(policy.reads)) return refuse(hiddenTerms)
    const on = current && this.contract(view, current.id, state, current)
    if (!on) return unreadable(view, policy.reads, incompleteLedger)
    const { ledger, line, proposal } = on
    const agreement = view.one('facilities.agreement', ledger.facility.links.agreement)
    const form = ledger.facility.values.financing_form
    if (form === undefined) return refuse(hiddenTerms)
    const assetTransactions = view.all('financing_servicing.asset_transaction')
      .filter(row => row.links.financing_contract === proposal.id)
      .flatMap(row => {
        const tx = AssetTransaction.of({ ...row.values, ...row.links, id: row.id })
        return tx ? [tx] : []
      })
    const beneficiaryTypes = view.all('facilities.agreement_party')
      .filter(row => row.state !== 'withdrawn' && row.links.agreement === ledger.facility.links.agreement && row.values.role === 'beneficiary')
      .map(row => row.values.beneficiary_type)
    return decide(policy, {
      agreement: agreement?.state ?? undefined,
      facility: ledger.facility.state ?? undefined,
      ...(form === 'murabaha' && {
        murabaha: {
          resolution: agreement?.values.shariah_resolution,
          revision: agreement?.revision ?? null,
          person: human ? actor : undefined,
        },
      }),
      line,
      proposal,
      assetTransactions,
      beneficiaryTypes,
      period: fundingPeriod(view, ledger.facility, proposal.value_date),
    })
  }

  /** Which funded contracts a new receipt may name. */
  repayable(view: ObjectView): Result<void> {
    return somethingToRepay.holds(repayableContracts(view)) ? done : unreadable(view, ledgerReads, somethingToRepay)
  }

  /** Record a pending or externally settled receipt against a funded contract, never exceeding contractual sale price. */
  recordReceipt(
    view: ObjectView,
    proposed: Proposed<'financing_servicing.receipt'>,
    state: 'pending' | 'settled' = 'pending',
  ): Result<ActionOutcome<'financing_servicing.receipt'>> {
    const source = funded(view, proposed.links.financing_contract)
    if (!source) return unreadable(view, ledgerReads, incompleteLedger)
    const { amount, currency, value_date } = proposed.values
    if (!amount || !currency || !value_date) return invalid
    const payment = Receipt.of({
      ...proposed.values, id: proposed.id, state, financing_contract: proposed.links.financing_contract,
    })
    if (!payment) return refuse({ key: 'invalid_amount', label: amountWords })
    if (!facilityCurrency.holds({ entry: payment.currency, facility: source.line.currency })) return refuse(facilityCurrency)
    if (!afterDrawdown.holds({ repaid: payment.value_date, drawn: source.contract.value_date })) return refuse(afterDrawdown)

    const nextReceipts = [...source.line.receipts, { ...payment, financing_contract: source.contract.id }]
    const position = servicingPosition({ ...source.line, receipts: nextReceipts }, value_date)
    if (position.ok) return unchanged
    if (state === 'settled' && position.error.code === 'inconsistent_settlement') {
      const closedContracts = source.line.contracts.map(c => c.id === source.contract.id ? { ...c, state: 'repaid' } : c)
      const closed = servicingPosition({ ...source.line, contracts: closedContracts, receipts: nextReceipts }, value_date)
      if (closed.ok) return unchanged
    }
    return ledgerRefusal(position.error.code)
  }

  /**
   * Settle a pending receipt. Leaves the contract funded until full contractual `sale_price`
   * (`purchase_cost + agreed_profit`, and both cost & profit components if allocated) is settled,
   * at which point the final settlement closes the contract in the same revision.
   */
  settleReceipt(
    view: ObjectView,
    current: SuiteRecord<'financing_servicing.receipt'> | undefined,
  ): Result<ActionOutcome<'financing_servicing.receipt'>> {
    const source = current?.state === 'pending' ? funded(view, current.links.financing_contract) : undefined
    if (!current || !source) return invalid
    const decision = settlement(source.line, current.id)
    if (!decision.ok) return refuse(incompleteLedger)
    if (decision.value !== 'repaid') return unchanged
    const effect: LinkedChange = {
      object: 'financing_servicing.financing_contract',
      id: source.contract.id,
      action: 'close_contract',
      to: 'repaid',
    }
    return { ok: true, value: { effect } }
  }
}

export const servicingLedgers = new ServicingLedgers()

/** Utility to check exact Money balance for an obligation component. */
export function sumMoney(values: readonly (string | null | undefined)[], currency: string): Money | undefined {
  let total = Money.of('0', currency)
  if (!total) return
  for (const val of values) {
    if (val == null || val === '') continue
    const m = Money.of(val, currency)
    if (!m) return
    total = total.plus(m)
  }
  return total
}
