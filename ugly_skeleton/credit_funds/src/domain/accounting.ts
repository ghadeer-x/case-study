/**
 * Double-entry accounting domain model & trial-balance reconciliation.
 * Rules:
 * - Every posted journal entry has >= 2 lines in its single currency with `sum(debit) === sum(credit)`.
 * - Posted entries are immutable; corrections happen only through reversal entries.
 * - Trial balance computes net debit/credit per account and verifies total debits === total credits.
 * @module
 */
import type { ObjectContract } from '@a27/ontology-sdk/rules'
import { isCurrencyCode, Money, validDay, type CalendarDay, type CurrencyCode, type RecordId } from '@a27/ontology-sdk/values'

type Text = string | null | undefined

export class AccountingBook implements ObjectContract<'accounting.accounting_book'> {
  readonly id: RecordId<'accounting.accounting_book'>
  readonly book_name: string
  readonly currency: CurrencyCode
  readonly accounting_standard: 'ifrs_saudi'
  readonly policy_version: string
  readonly external_ref: string | null
  readonly book_fund: RecordId<'investments.fund'> | null
  readonly book_entity: RecordId<'directory.organization'> | null

  private constructor(fields: AccountingBook) {
    this.id = fields.id
    this.book_name = fields.book_name
    this.currency = fields.currency
    this.accounting_standard = fields.accounting_standard
    this.policy_version = fields.policy_version
    this.external_ref = fields.external_ref
    this.book_fund = fields.book_fund
    this.book_entity = fields.book_entity
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; book_name?: Text; currency?: Text; accounting_standard?: 'ifrs_saudi' | null
    policy_version?: Text; external_ref?: Text; book_fund?: Text; book_entity?: Text
  }>): AccountingBook | undefined {
    const { book_name, currency, accounting_standard, policy_version } = fields
    if (!book_name?.trim() || !isCurrencyCode(currency) || !accounting_standard || !policy_version?.trim()) return
    return new AccountingBook({
      id: fields.id ?? '',
      book_name,
      currency: currency as CurrencyCode,
      accounting_standard,
      policy_version,
      external_ref: fields.external_ref ?? null,
      book_fund: fields.book_fund ?? null,
      book_entity: fields.book_entity ?? null,
    })
  }
}

export class Account implements ObjectContract<'accounting.account'> {
  readonly id: RecordId<'accounting.account'>
  readonly account_code: string
  readonly account_name: string
  readonly account_class: 'asset' | 'contra_asset' | 'liability' | 'equity' | 'income' | 'expense'
  readonly normal_balance: 'debit' | 'credit'
  readonly book: RecordId<'accounting.accounting_book'>

  private constructor(fields: Account) {
    this.id = fields.id
    this.account_code = fields.account_code
    this.account_name = fields.account_name
    this.account_class = fields.account_class
    this.normal_balance = fields.normal_balance
    this.book = fields.book
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; account_code?: Text; account_name?: Text
    account_class?: Account['account_class'] | null; normal_balance?: Account['normal_balance'] | null; book?: Text
  }>): Account | undefined {
    const { account_code, account_name, account_class, normal_balance, book } = fields
    if (!account_code?.trim() || !account_name?.trim() || !account_class || !normal_balance || !book) return
    return new Account({ id: fields.id ?? '', account_code, account_name, account_class, normal_balance, book })
  }
}

export class JournalEntry implements ObjectContract<'accounting.journal_entry'> {
  readonly id: RecordId<'accounting.journal_entry'>
  readonly state: ObjectContract<'accounting.journal_entry'>['state']
  readonly accounting_date: CalendarDay
  readonly effective_date: CalendarDay
  readonly currency: CurrencyCode
  readonly description: string
  readonly policy_version: string
  readonly source_event_ref: string | null
  readonly approval_ref: string | null
  readonly external_ref: string | null
  readonly book: RecordId<'accounting.accounting_book'>
  readonly reverses: RecordId<'accounting.journal_entry'> | null
  readonly posting_contract: RecordId<'financing_servicing.financing_contract'> | null
  readonly posting_receipt: RecordId<'financing_servicing.receipt'> | null
  readonly posting_acquisition: RecordId<'investments.portfolio_acquisition'> | null
  readonly posting_valuation: RecordId<'investments.position_valuation'> | null

  private constructor(fields: JournalEntry) {
    this.id = fields.id
    this.state = fields.state
    this.accounting_date = fields.accounting_date
    this.effective_date = fields.effective_date
    this.currency = fields.currency
    this.description = fields.description
    this.policy_version = fields.policy_version
    this.source_event_ref = fields.source_event_ref
    this.approval_ref = fields.approval_ref
    this.external_ref = fields.external_ref
    this.book = fields.book
    this.reverses = fields.reverses
    this.posting_contract = fields.posting_contract
    this.posting_receipt = fields.posting_receipt
    this.posting_acquisition = fields.posting_acquisition
    this.posting_valuation = fields.posting_valuation
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; state?: JournalEntry['state'] | null; accounting_date?: Text; effective_date?: Text; currency?: Text
    description?: Text; policy_version?: Text; source_event_ref?: Text; approval_ref?: Text; external_ref?: Text
    book?: Text; reverses?: Text
    posting_contract?: Text; posting_receipt?: Text; posting_acquisition?: Text; posting_valuation?: Text
  }>): JournalEntry | undefined {
    const { state, accounting_date, effective_date, currency, description, policy_version, book } = fields
    if (!state || !accounting_date || !effective_date || !validDay(accounting_date) || !validDay(effective_date) ||
        !isCurrencyCode(currency) || !description?.trim() || !policy_version?.trim() || !book) return
    return new JournalEntry({
      id: fields.id ?? '',
      state,
      accounting_date,
      effective_date,
      currency: currency as CurrencyCode,
      description,
      policy_version,
      source_event_ref: fields.source_event_ref ?? null,
      approval_ref: fields.approval_ref ?? null,
      external_ref: fields.external_ref ?? null,
      book,
      reverses: fields.reverses ?? null,
      posting_contract: fields.posting_contract ?? null,
      posting_receipt: fields.posting_receipt ?? null,
      posting_acquisition: fields.posting_acquisition ?? null,
      posting_valuation: fields.posting_valuation ?? null,
    })
  }
}

export class JournalLine implements ObjectContract<'accounting.journal_line'> {
  readonly id: RecordId<'accounting.journal_line'>
  readonly side: 'debit' | 'credit'
  readonly line_amount: Money
  readonly amount: `${number}`
  readonly currency: CurrencyCode
  readonly memo: string | null
  readonly entry: RecordId<'accounting.journal_entry'>
  readonly account: RecordId<'accounting.account'>

  private constructor(fields: Omit<JournalLine, 'amount' | 'currency'>) {
    this.id = fields.id
    this.side = fields.side
    this.line_amount = fields.line_amount
    this.amount = fields.line_amount.amount
    this.currency = fields.line_amount.currency
    this.memo = fields.memo
    this.entry = fields.entry
    this.account = fields.account
    Object.freeze(this)
  }

  static of(fields: Readonly<{
    id?: Text; side?: 'debit' | 'credit' | null; amount?: Text; currency?: Text; memo?: Text; entry?: Text; account?: Text
  }>): JournalLine | undefined {
    const lineAmount = Money.of(fields.amount, fields.currency)
    const { side, entry, account } = fields
    if (!lineAmount?.isPositive() || !side || !entry || !account) return
    return new JournalLine({
      id: fields.id ?? '',
      side,
      line_amount: lineAmount,
      memo: fields.memo ?? null,
      entry,
      account,
    })
  }
}

export function isBalancedJournal(
  lines: readonly Readonly<{ side: 'debit' | 'credit'; amount: string; currency: string }>[],
  currency: CurrencyCode,
): boolean {
  if (lines.length < 2) return false
  let debit = 0n
  let credit = 0n
  for (const line of lines) {
    if (line.currency !== currency) return false
    const money = Money.of(line.amount, currency)
    if (!money?.isPositive()) return false
    if (line.side === 'debit') debit += money.minor
    else credit += money.minor
  }
  return debit > 0n && debit === credit
}

export type AccountBalanceRow = Readonly<{
  account_id: string
  account_code: string
  account_name: string
  account_class: Account['account_class']
  normal_balance: Account['normal_balance']
  debit_total: `${number}`
  credit_total: `${number}`
  net_balance: `${number}`
}>

export type TrialBalance = Readonly<{
  currency: CurrencyCode
  as_of: string
  total_debits: `${number}`
  total_credits: `${number}`
  balanced: boolean
  accounts: readonly AccountBalanceRow[]
}>

export function computeTrialBalance(input: Readonly<{
  currency: CurrencyCode
  as_of: string
  accounts: readonly Account[]
  entries: readonly JournalEntry[]
  lines: readonly JournalLine[]
}>): TrialBalance {
  const { currency, as_of, accounts, entries, lines } = input
  const eligibleEntries = new Set(entries.filter(e => e.accounting_date <= as_of).map(e => e.id))
  const debitByAccount = new Map<string, bigint>()
  const creditByAccount = new Map<string, bigint>()
  let totalDebits = 0n
  let totalCredits = 0n
  for (const line of lines) {
    if (!eligibleEntries.has(line.entry)) continue
    if (line.side === 'debit') {
      debitByAccount.set(line.account, (debitByAccount.get(line.account) ?? 0n) + line.line_amount.minor)
      totalDebits += line.line_amount.minor
    } else {
      creditByAccount.set(line.account, (creditByAccount.get(line.account) ?? 0n) + line.line_amount.minor)
      totalCredits += line.line_amount.minor
    }
  }
  const rows: AccountBalanceRow[] = [...accounts]
    .sort((a, b) => a.account_code.localeCompare(b.account_code))
    .map(acc => {
      const deb = debitByAccount.get(acc.id) ?? 0n
      const cred = creditByAccount.get(acc.id) ?? 0n
      const net = acc.normal_balance === 'debit' ? deb - cred : cred - deb
      return {
        account_id: acc.id,
        account_code: acc.account_code,
        account_name: acc.account_name,
        account_class: acc.account_class,
        normal_balance: acc.normal_balance,
        debit_total: Money.ofMinor(deb, currency).amount,
        credit_total: Money.ofMinor(cred, currency).amount,
        net_balance: Money.ofMinor(net, currency).amount,
      }
    })
  return {
    currency,
    as_of,
    total_debits: Money.ofMinor(totalDebits, currency).amount,
    total_credits: Money.ofMinor(totalCredits, currency).amount,
    balanced: totalDebits === totalCredits,
    accounts: rows,
  }
}
