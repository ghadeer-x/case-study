/** Every object bound by the Credit Funds Suite (`investments` and `accounting`). @module */
import type { AnyBinding } from '@a27/ontology-sdk/rules'
import { account } from '#application/aggregates/accounting/account'
import { accountingBook } from '#application/aggregates/accounting/accounting_book'
import { journalEntry } from '#application/aggregates/accounting/journal_entry'
import { journalLine } from '#application/aggregates/accounting/journal_line'
import { fund } from '#application/aggregates/investments/fund'
import { investmentPosition } from '#application/aggregates/investments/investment_position'
import { portfolio } from '#application/aggregates/investments/portfolio'
import { portfolioAcquisition } from '#application/aggregates/investments/portfolio_acquisition'
import { positionRight } from '#application/aggregates/investments/position_right'
import { positionValuation } from '#application/aggregates/investments/position_valuation'

export const creditFundsBindings: readonly AnyBinding[] = [
  fund, portfolio, portfolioAcquisition, investmentPosition, positionRight, positionValuation,
  accountingBook, account, journalEntry, journalLine,
]
