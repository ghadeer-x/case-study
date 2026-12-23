/**
 * Double-entry journal line enforcing same currency, book membership, positive Money,
 * and clearing the batch-pending obligation only when `lines.length >= 2 && sum(debit) === sum(credit)`.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import type { CurrencyCode } from '@a27/ontology-sdk/values'
import { isBalancedJournal, JournalLine } from '#domain/accounting'
import { refuse } from '#domain/refusal'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import { JOURNAL_PENDING_PREFIX } from '#application/aggregates/accounting/journal_entry'

type K = 'accounting.journal_line'
const { actions } = suite.accounting.journal_line

class AddLine implements ActionCommand<K, 'add_line'> {
  readonly action = actions.add_line

  execute({ proposed, scope: { view }, pending }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const entry = view.one('accounting.journal_entry', proposed.links.entry)
    const acc = view.one('accounting.account', proposed.links.account)
    if (!entry || !acc || entry.state !== 'posted' || !entry.values.currency) {
      return { ok: false, error: 'invalid' }
    }
    if (acc.links.book !== entry.links.book) {
      return refuse({
        key: 'account_book_mismatch',
        label: {
          en: 'Journal line account must belong to the same accounting book as the journal entry.',
          ar: 'يلزم أن ينتمي الحساب المحاسبي إلى الدفتر المحاسبي نفسه الخاص بالقيد.',
        },
      })
    }
    if (proposed.values.currency !== entry.values.currency) {
      return refuse({
        key: 'journal_line_currency_mismatch',
        label: {
          en: 'Journal line currency must match its parent journal entry currency.',
          ar: 'يلزم أن تطابق عملة بند القيد عملة القيد المحاسبي.',
        },
      })
    }
    if (!pending) {
      return refuse({
        key: 'journal_entry_immutable',
        label: {
          en: 'Posted journal entries are immutable. Record a reversal entry instead.',
          ar: 'القيود المحاسبية المرحّلة غير قابلة للتعديل؛ يُسجّل قيد عكسي بدلاً من ذلك.',
        },
      })
    }
    const existing = view.all('accounting.journal_line')
      .filter(row => row.links.entry === entry.id && row.id !== proposed.id)
      .map(row => ({
        side: row.values.side as 'debit' | 'credit',
        amount: row.values.amount ?? '',
        currency: row.values.currency ?? '',
      }))
    const allLines = [
      ...existing,
      {
        side: proposed.values.side as 'debit' | 'credit',
        amount: proposed.values.amount ?? '',
        currency: proposed.values.currency ?? '',
      },
    ]
    const key = JOURNAL_PENDING_PREFIX + entry.id
    if (isBalancedJournal(allLines, entry.values.currency as CurrencyCode)) {
      pending.delete(key)
    } else {
      pending.add(key)
    }
    return { ok: true, value: {} }
  }
}

export const journalLine = {
  object: suite.accounting.journal_line,
  read: ({ id, values, links }) => JournalLine.of({ ...values, ...links, id }),
  rules: [amountAboveZero<JournalLine>(record => record.line_amount)],
  commands: {
    add_line: new AddLine(),
  },
} satisfies ObjectBinding<K, JournalLine>
