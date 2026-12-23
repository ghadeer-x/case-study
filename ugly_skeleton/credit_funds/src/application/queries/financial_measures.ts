/**
 * CMA fund & IFRS accounting read projections over `ObjectView`:
 * - Trial balance per accounting book (`as_of`)
 * - Separated financial measures per financing contract & latest dated `position_valuation` (`as_of`)
 * @module
 */
import type { ObjectView } from '@a27/ontology-sdk/rules'
import { isCurrencyCode, Money, type CurrencyCode, type RecordId } from '@a27/ontology-sdk/values'
import { Account, computeTrialBalance, JournalEntry, JournalLine, type TrialBalance } from '#domain/accounting'
import { computeSeparatedMeasures, type SeparatedMeasures } from '#domain/financial_measures'

export function bookTrialBalance(
  view: ObjectView,
  bookId: RecordId<'accounting.accounting_book'>,
  asOf: string,
): TrialBalance | undefined {
  const book = view.one('accounting.accounting_book', bookId)
  if (!book || !isCurrencyCode(book.values.currency)) return undefined
  const currency = book.values.currency as CurrencyCode
  const accounts = view.all('accounting.account')
    .filter(row => row.links.book === bookId)
    .flatMap(row => {
      const parsed = Account.of({ ...row.values, ...row.links, id: row.id })
      return parsed ? [parsed] : []
    })
  const entries = view.all('accounting.journal_entry')
    .filter(row => row.links.book === bookId)
    .flatMap(row => {
      const parsed = JournalEntry.of({ ...row.values, ...row.links, id: row.id, state: row.state as JournalEntry['state'] })
      return parsed ? [parsed] : []
    })
  const entryIds = new Set(entries.map(e => e.id))
  const lines = view.all('accounting.journal_line')
    .filter(row => row.links.entry && entryIds.has(row.links.entry))
    .flatMap(row => {
      const parsed = JournalLine.of({ ...row.values, ...row.links, id: row.id })
      return parsed ? [parsed] : []
    })
  return computeTrialBalance({ currency, as_of: asOf, accounts, entries, lines })
}

/** Return the latest dated `position_valuation` snapshot on or before `as_of` for one position. */
export function latestPositionValuation(
  view: ObjectView,
  positionId: RecordId<'investments.investment_position'>,
  asOf: string,
) {
  const matching = view.all('investments.position_valuation')
    .filter(row => row.links.position === positionId && row.values.as_of && row.values.as_of <= asOf)
    .sort((a, b) => (a.values.as_of ?? '').localeCompare(b.values.as_of ?? ''))
  return matching[matching.length - 1]
}

export function contractFinancialMeasures(
  view: ObjectView,
  contractId: RecordId<'financing_servicing.financing_contract'>,
  asOf: string,
  options?: Readonly<{
    bookId?: RecordId<'accounting.accounting_book'>
    positionId?: RecordId<'investments.investment_position'>
  }>,
): SeparatedMeasures | undefined {
  const contract = view.one('financing_servicing.financing_contract', contractId)
  if (!contract || !isCurrencyCode(contract.values.currency) || !contract.values.purchase_cost) return undefined
  const currency = contract.values.currency as CurrencyCode

  const obligations = view.all('financing_servicing.obligation')
    .filter(row => row.links.financing_contract === contractId)
    .map(row => ({
      id: row.id,
      due_date: row.values.due_date ?? '',
      state: row.state ?? '',
      purchase_cost_due: row.values.purchase_cost_due ?? '0',
      profit_due: row.values.profit_due ?? '0',
    }))

  const settledReceipts = view.all('financing_servicing.receipt')
    .filter(row => row.links.financing_contract === contractId && row.state === 'settled')
    .map(row => ({
      id: row.id,
      amount: row.values.amount ?? '0',
      value_date: row.values.value_date ?? '',
    }))
  const settledReceiptIds = new Set(settledReceipts.map(r => r.id))

  const settledAllocations = view.all('financing_servicing.allocation')
    .filter(row => row.links.receipt && settledReceiptIds.has(row.links.receipt))
    .map(row => ({
      receipt: row.links.receipt!,
      obligation: row.links.obligation ?? '',
      purchase_cost_amount: row.values.purchase_cost_amount ?? '0',
      profit_amount: row.values.profit_amount ?? '0',
      fee_amount: row.values.fee_amount ?? null,
    }))

  let recognizedProfit: string | null = null
  let deferredProfit: string | null = null
  if (options?.bookId) {
    const tb = bookTrialBalance(view, options.bookId, asOf)
    if (tb && tb.currency === currency) {
      let incomeMinor = 0n
      let contraMinor = 0n
      for (const acc of tb.accounts) {
        const net = Money.of(acc.net_balance, currency)?.minor ?? 0n
        if (acc.account_class === 'income') incomeMinor += net
        if (acc.account_class === 'contra_asset') contraMinor += net
      }
      recognizedProfit = Money.ofMinor(incomeMinor, currency).amount
      deferredProfit = Money.ofMinor(contraMinor, currency).amount
    }
  }

  const valuation = options?.positionId ? latestPositionValuation(view, options.positionId, asOf) : undefined

  return computeSeparatedMeasures({
    currency,
    as_of: asOf,
    purchase_cost: contract.values.purchase_cost,
    agreed_profit: contract.values.agreed_profit ?? '0',
    obligations,
    settled_receipts: settledReceipts,
    settled_allocations: settledAllocations,
    recognized_profit: recognizedProfit,
    deferred_profit: deferredProfit,
    reported_ecl_allowance: valuation?.values.ecl_allowance ?? null,
    reported_carrying_amount: valuation?.values.carrying_amount ?? null,
  })
}
