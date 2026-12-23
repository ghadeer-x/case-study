/**
 * Immutable double-entry journal entry with typed source-event posting links.
 * Posting opens a batch-pending balance obligation (`journal:<id>`) that must be satisfied by
 * `journal_line.add_line` steps with `>= 2` lines and `sum(debit) === sum(credit)` before commit.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { JournalEntry } from '#domain/accounting'
import { refuse } from '#domain/refusal'

type K = 'accounting.journal_entry'
const { actions } = suite.accounting.journal_entry

export const JOURNAL_PENDING_PREFIX = 'journal:'

class PostJournal implements ActionCommand<K, 'post_journal'> {
  readonly action = actions.post_journal

  execute({ proposed, scope: { view }, pending }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const book = view.one('accounting.accounting_book', proposed.links.book)
    if (!book || !book.values.currency || proposed.values.currency !== book.values.currency) {
      return refuse({
        key: 'journal_currency_mismatch',
        label: {
          en: 'Journal entry currency must match its accounting book currency.',
          ar: 'يلزم أن تطابق عملة القيد المحاسبي عملة الدفتر المحاسبي.',
        },
      })
    }
    if (proposed.links.reverses) {
      const target = view.one('accounting.journal_entry', proposed.links.reverses)
      if (!target || target.links.book !== book.id || target.state !== 'posted') {
        return refuse({
          key: 'invalid_reversal_target',
          label: {
            en: 'A reversal entry must target a posted journal entry in the same accounting book.',
            ar: 'يلزم أن يستهدف القيد العكسي قيداً مرحّلاً في الدفتر المحاسبي نفسه.',
          },
        })
      }
    }
    // Validate typed source-event posting links: at most one primary source and matching currency.
    const typedSources = [
      proposed.links.posting_contract ? { kind: 'contract' as const, id: proposed.links.posting_contract } : null,
      proposed.links.posting_receipt ? { kind: 'receipt' as const, id: proposed.links.posting_receipt } : null,
      proposed.links.posting_acquisition ? { kind: 'acquisition' as const, id: proposed.links.posting_acquisition } : null,
      proposed.links.posting_valuation ? { kind: 'valuation' as const, id: proposed.links.posting_valuation } : null,
    ].filter((s): s is NonNullable<typeof s> => s !== null)

    if (typedSources.length > 1) {
      return refuse({
        key: 'multiple_posting_sources',
        label: {
          en: 'A journal entry may link to at most one typed source event (contract, receipt, acquisition, or valuation).',
          ar: 'لا يجوز ربط القيد المحاسبي بأكثر من حدث مصدر واحد في وقت واحد.',
        },
      })
    }
    if (typedSources.length === 1) {
      const src = typedSources[0]
      const currency = src.kind === 'contract'
        ? view.one('financing_servicing.financing_contract', src.id)?.values.currency
        : src.kind === 'receipt'
          ? view.one('financing_servicing.receipt', src.id)?.values.currency
          : src.kind === 'acquisition'
            ? view.one('investments.portfolio_acquisition', src.id)?.values.currency
            : view.one('investments.position_valuation', src.id)?.values.currency
      if (!currency || currency !== book.values.currency) {
        return refuse({
          key: 'posting_source_currency_mismatch',
          label: {
            en: 'The linked posting source event must exist and match the accounting book currency.',
            ar: 'يلزم أن يكون الحدث المصدر موجوداً وموافقاً لعملة الدفتر المحاسبي.',
          },
        })
      }
    }
    if (!pending) {
      return refuse({
        key: 'unbalanced_journal',
        label: {
          en: 'A journal entry must be posted with at least two balanced debit and credit lines.',
          ar: 'يلزم ترحيل القيد المحاسبي مع بندين متوازنين على الأقل للمدين والدائن.',
        },
      })
    }
    pending.add(JOURNAL_PENDING_PREFIX + proposed.id)
    return { ok: true, value: {} }
  }
}

class MarkReversed implements ActionCommand<K, 'mark_reversed'> {
  readonly action = actions.mark_reversed

  execute({ scope: { view, current } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    if (!current || current.state !== 'posted') return { ok: false, error: 'invalid' }
    const hasReversal = view.all('accounting.journal_entry')
      .some(row => row.links.reverses === current.id && row.state === 'posted')
    if (!hasReversal) {
      return refuse({
        key: 'reversal_entry_required',
        label: {
          en: 'Post a balancing reversal journal entry before marking this entry as reversed.',
          ar: 'يلزم ترحيل قيد عكسي متوازن قبل إثبات عكس هذا القيد.',
        },
      })
    }
    return { ok: true, value: {} }
  }
}

export const journalEntry = {
  object: suite.accounting.journal_entry,
  read: ({ id, values, links }, state) =>
    JournalEntry.of({ ...values, ...links, id, state: state as JournalEntry['state'] }),
  commands: {
    post_journal: new PostJournal(),
    mark_reversed: new MarkReversed(),
  },
} satisfies ObjectBinding<K, JournalEntry>
