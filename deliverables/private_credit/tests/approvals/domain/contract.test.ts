/** The terms in force once an agreement and its letters are read together, and where they contradict each other. @module */
import { test } from 'node:test'
import { changeDays, citesAnotherCovenant, letterPredates, supersededChanges, termInForce, type Change } from '#domain/contract'
import { Approval } from '#tests/harness/approval'

const change = (id: string, value: string, letter_date: string, effective_date: string, end_date?: string): Change =>
  ({ id, value, letter_date, effective_date, end_date })
const said = (original: string | null, changes: Change[], day: string) => {
  const term = termInForce(original, changes, day)
  return term.ok ? term.value : term.error
}

test('the latest change governs from its first day, and a change that ends gives way to what it replaced', () => {
  // Given a margin of 375, cut to 350 in July, to 315 from December, and to 290 for one quarter of 2026
  const letters = [change('first', '350', '2025-06-15', '2025-07-01'), change('second', '315', '2025-11-20', '2025-12-01'),
    change('holiday', '290', '2026-03-01', '2026-04-01', '2026-06-30')]
  const days = ['2025-06-30', '2025-07-01', '2025-11-30', '2025-12-01', '2026-04-01', '2026-06-30', '2026-07-01']
  // When each day is asked, in any order of the letters
  const read = (changes: Change[]) => Object.fromEntries(days.map(day => [day, said('375', changes, day)]))
  // Then only the change replaced for good is superseded
  Approval.verify(import.meta.url, 'in_force', {
    terms: read(letters), sameInAnyOrder: JSON.stringify(read([...letters].reverse())) === JSON.stringify(read(letters)),
    superseded: [...supersededChanges(letters)], days: changeDays(letters, '2025-07-01'),
  })
})

test('letters that leave the governing value open give none', () => {
  // Given letters whose order the documents do not settle, and terms with a missing or impossible date
  const letter = change('a', '350', '2025-06-15', '2025-07-01')
  const cases = {
    sameDayDifferentValues: said('375', [letter, change('b', '340', '2025-06-15', '2025-07-01')], '2025-08-01'),
    sameDaySameValue: said('375', [letter, change('b', '350.0', '2025-06-15', '2025-07-01')], '2025-08-01'),
    // An earlier start in a later letter: did the parties mean to replace the change that starts later?
    laterLetterEarlierStart: said('375', [letter, change('b', '340', '2025-07-20', '2025-06-01')], '2025-08-01'),
    sameStartLaterLetter: said('375', [letter, change('b', '340', '2025-07-20', '2025-07-01')], '2025-08-01'),
    noLetterDate: said('375', [change('a', '350', '', '2025-07-01')], '2025-08-01'),
    endsBeforeItStarts: said('375', [change('a', '350', '2025-06-15', '2025-07-01', '2025-01-01')], '2025-08-01'),
    notStated: said(null, [], '2025-08-01'),
    statedOnlyByTheLetter: said(null, [letter], '2025-08-01'),
    impossibleDay: said('375', [], '2025-02-30'),
  }
  // When a day after them is asked
  // Then no value is chosen for the reader
  Approval.verify(import.meta.url, 'open', cases)
})

test('a letter contradicts an agreement signed after it, or a clause that holds another covenant', () => {
  // Given Leverage in clause 5(a) and debt service cover in clause 5(b)
  const leverage = { metric: 'leverage', clause: '5(a)' }, cover = { metric: 'debt_service_cover', clause: '5(b)' }
  const cites = (clauses: string[], covenant: { metric: string; clause?: string | null } = leverage, held = [leverage, cover]) =>
    citesAnotherCovenant(clauses, covenant, held) ?? 'nothing'
  // When a letter changes Leverage and cites each of these
  // Then only a clause that holds the other covenant and not this one is a contradiction
  Approval.verify(import.meta.url, 'contradictions', {
    own: cites(['5(a)']), other: cites(['5(b)']), written: cites(['Clause 5 (b)']), whole: cites(['5']), both: cites(['5(a)', '5(b)']),
    fiftyOne: cites(['5'], leverage, [leverage, { metric: 'debt_service_cover', clause: '51' }]), unknownClause: cites(['9']), nothingCited: cites([]),
    covenantWithoutClause: cites(['5(b)'], { metric: 'leverage' }, [{ metric: 'leverage', clause: '' }, cover]),
    dayBefore: letterPredates('2025-05-31', '2025-06-01') ?? 'nothing', sameDay: letterPredates('2025-06-01', '2025-06-01') ?? 'nothing',
    undated: letterPredates('2025-05-31', null) ?? 'nothing',
  })
})
