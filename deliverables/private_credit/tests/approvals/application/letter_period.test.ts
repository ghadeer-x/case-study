/** A changed margin takes effect for the period its letter gives, unless the change states its own. @module */
import { test } from 'node:test'
import type { ObjectView } from '@a27/ontology-sdk/rules'
import { termInForce } from '#domain/contract'
import { changesOf } from '#application/queries/changed_terms'
import { Approval } from '#tests/harness/approval'

/** One letter in force from July to September, and one margin change it makes, with or without a start of its own. */
function view(own: Readonly<{ effective_date: string | null; end_date: string | null }>): ObjectView {
  const letter = { id: 'L', state: undefined, links: { agreement: 'A' },
    values: { letter_date: '2026-06-15', effective_date: '2026-07-01', end_date: '2026-09-30' } }
  const change = { id: 'C', links: { amendment: 'L', pricing_term: 'P' }, values: { changed_term: 'margin', margin_bps: '310', ...own } }
  const rows: Record<string, readonly unknown[]> = { 'facilities.amendment': [letter], 'facilities.term_change': [change] }
  // Only the two reads the calculation makes. Anything else would be a fact this test does not supply.
  return {
    all: (object: string) => rows[object] ?? [],
    one: (object: string, id: string | null | undefined) => rows[object]?.find(row => (row as { id: string }).id === id),
  } as unknown as ObjectView
}

const margin = (facts: ObjectView, day: string) => {
  const result = termInForce('250', changesOf(facts, 'margin', 'P'), day)
  return result.ok ? result.value : result.error
}

test('a change with no period of its own follows its letter, and one with its own keeps it', () => {
  // Given a 250 bps margin, and a letter that sets 310 bps from July to September
  const followsLetter = view({ effective_date: null, end_date: null })
  const ownStart = view({ effective_date: '2026-05-01', end_date: null })
  // When the margin is asked for in June, August and December
  const on = (facts: ObjectView) => ({ june: margin(facts, '2026-06-15'), august: margin(facts, '2026-08-15'), december: margin(facts, '2026-12-15') })
  // Then a change without dates holds only while its letter does. One that states its own start holds from that day.
  Approval.verify(import.meta.url, 'period', { followsLetter: on(followsLetter), ownStart: on(ownStart) })
})
