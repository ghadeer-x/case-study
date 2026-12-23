/**
 * Separated Financial Measures & CMA Arrears Aging domain projection.
 * Keeps contractual balances, purchase cost, recognized profit, deferred profit, cash collected,
 * ECL allowance, carrying amount, and 90/180-day arrears strictly separate.
 * @module
 */
import { Money, validDay, type CurrencyCode } from '@a27/ontology-sdk/values'
import { arrearsBucket, type ArrearsBucket } from '#domain/cma_compliance'

export type SeparatedMeasures = Readonly<{
  currency: CurrencyCode
  as_of: string
  outstanding_purchase_cost: `${number}`
  outstanding_contractual_amount: `${number}`
  recognized_profit: `${number}`
  deferred_profit: `${number}`
  cash_collected: `${number}`
  reported_ecl_allowance: `${number}`
  carrying_amount: `${number}`
  days_past_due: number
  arrears_bucket: ArrearsBucket
}>

export type ContractMeasureInput = Readonly<{
  currency: CurrencyCode
  as_of: string
  purchase_cost: string
  agreed_profit: string
  obligations: readonly Readonly<{
    id: string
    due_date: string
    state: string
    purchase_cost_due: string
    profit_due: string
  }>[]
  settled_receipts: readonly Readonly<{
    id: string
    amount: string
    value_date: string
  }>[]
  settled_allocations: readonly Readonly<{
    receipt: string
    obligation: string
    purchase_cost_amount: string
    profit_amount: string
    fee_amount?: string | null
  }>[]
  recognized_profit?: string | null
  deferred_profit?: string | null
  reported_ecl_allowance?: string | null
  reported_carrying_amount?: string | null
}>

export function computeSeparatedMeasures(input: ContractMeasureInput): SeparatedMeasures {
  const { currency, as_of } = input
  const cost = Money.of(input.purchase_cost, currency) ?? Money.zero(currency)
  const profit = Money.of(input.agreed_profit, currency) ?? Money.zero(currency)
  const salePrice = cost.plus(profit)

  const effectiveReceipts = input.settled_receipts.filter(r => !validDay(as_of) || r.value_date <= as_of)
  const effectiveReceiptIds = new Set(effectiveReceipts.map(r => r.id))

  let cashCollectedMinor = 0n
  for (const r of effectiveReceipts) {
    cashCollectedMinor += Money.of(r.amount, currency)?.minor ?? 0n
  }

  const effectiveAllocs = input.settled_allocations.filter(a => effectiveReceiptIds.has(a.receipt))
  let allocatedCostMinor = 0n
  let allocatedProfitMinor = 0n
  const paidByObligation = new Map<string, bigint>()
  for (const a of effectiveAllocs) {
    const c = Money.of(a.purchase_cost_amount, currency)?.minor ?? 0n
    const p = Money.of(a.profit_amount, currency)?.minor ?? 0n
    allocatedCostMinor += c
    allocatedProfitMinor += p
    paidByObligation.set(a.obligation, (paidByObligation.get(a.obligation) ?? 0n) + c + p)
  }

  const hasAllocations = effectiveAllocs.length > 0
  const outstandingContractualMinor = hasAllocations
    ? (salePrice.minor > (allocatedCostMinor + allocatedProfitMinor) ? salePrice.minor - allocatedCostMinor - allocatedProfitMinor : 0n)
    : (salePrice.minor > cashCollectedMinor ? salePrice.minor - cashCollectedMinor : 0n)

  const outstandingPurchaseCostMinor = hasAllocations
    ? (cost.minor > allocatedCostMinor ? cost.minor - allocatedCostMinor : 0n)
    : (cost.minor > cashCollectedMinor ? cost.minor - cashCollectedMinor : 0n)

  const recognizedMinor = input.recognized_profit != null
    ? (Money.of(input.recognized_profit, currency)?.minor ?? 0n)
    : 0n
  const deferredMinor = input.deferred_profit != null
    ? (Money.of(input.deferred_profit, currency)?.minor ?? 0n)
    : (profit.minor > recognizedMinor ? profit.minor - recognizedMinor : 0n)
  const eclMinor = input.reported_ecl_allowance != null
    ? (Money.of(input.reported_ecl_allowance, currency)?.minor ?? 0n)
    : 0n
  const derivedCarryingMinor = outstandingContractualMinor - deferredMinor - eclMinor
  const carryingMinor = input.reported_carrying_amount != null
    ? (Money.of(input.reported_carrying_amount, currency)?.minor ?? 0n)
    : (derivedCarryingMinor > 0n ? derivedCarryingMinor : 0n)

  const unpaidDueDates: string[] = []
  for (const obl of input.obligations) {
    if (obl.state !== 'scheduled') continue
    const dueTotal = (Money.of(obl.purchase_cost_due, currency)?.minor ?? 0n) +
      (Money.of(obl.profit_due, currency)?.minor ?? 0n)
    const paid = paidByObligation.get(obl.id) ?? 0n
    if (paid < dueTotal) unpaidDueDates.push(obl.due_date)
  }
  const aging = arrearsBucket(unpaidDueDates, as_of)

  return {
    currency,
    as_of,
    outstanding_purchase_cost: Money.ofMinor(outstandingPurchaseCostMinor, currency).amount,
    outstanding_contractual_amount: Money.ofMinor(outstandingContractualMinor, currency).amount,
    recognized_profit: Money.ofMinor(recognizedMinor, currency).amount,
    deferred_profit: Money.ofMinor(deferredMinor, currency).amount,
    cash_collected: Money.ofMinor(cashCollectedMinor, currency).amount,
    reported_ecl_allowance: Money.ofMinor(eclMinor, currency).amount,
    carrying_amount: Money.ofMinor(carryingMinor, currency).amount,
    days_past_due: aging.daysPastDue,
    arrears_bucket: aging.bucket,
  }
}
