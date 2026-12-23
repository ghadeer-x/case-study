/**
 * What an agreement says once its letters are read with it: the terms in force on a day, and where a letter
 * contradicts the agreement it changes.
 *
 * Rules:
 * - A letter never edits the original term. The term in force is worked out from the original and every change.
 * - The latest change governs: the one that starts last and stands in the latest letter. When the two disagree and the
 *   values differ, no value is given, because nothing in the documents says which one the parties meant.
 * - A change with an end gives way to what it replaced once it ends.
 * - A contradiction names no winner. A person decides, whether the letter was imported or typed.
 *
 * Not here:
 * - Covenant limits, which name the limit they override. (domain/covenants.ts)
 * @module
 */
import { compareDecimals, isDecimal, validDay } from '@a27/ontology-sdk/values'
import { covers } from '#domain/period'

/** A new value for one term, with the date of the letter that sets it. */
export type Change = Readonly<{
  id: string; value: string; letter_date: string; effective_date: string; end_date?: string | null
}>

export type NoTerm = 'conflicting_changes' | 'incomplete_terms' | 'not_stated'
export type TermInForce =
  | Readonly<{ ok: true; value: string; /** Absent while the original term applies. */ change?: Change }>
  | Readonly<{ ok: false; error: NoTerm }>
const refuse = (error: NoTerm): TermInForce => ({ ok: false, error })

/** Whether `later` takes the place of `earlier` on a day both apply. */
const governs = (later: Change, earlier: Change) =>
  later.effective_date >= earlier.effective_date && later.letter_date >= earlier.letter_date &&
  (later.effective_date > earlier.effective_date || later.letter_date > earlier.letter_date)

const same = (a: string, b: string) => a === b || isDecimal(a) && isDecimal(b) && compareDecimals(a, b) === 0

/** The value of one term on one day. `original` is null when the agreement gives none. */
export function termInForce(original: string | null, changes: readonly Change[], day: string): TermInForce {
  if (!validDay(day)) return refuse('incomplete_terms')
  const active: Change[] = []
  for (const change of changes) {
    const applies = covers({ ...change, test_dates: [] }, day)
    if (applies === undefined || !change.value || !validDay(change.letter_date)) return refuse('incomplete_terms')
    if (applies) active.push(change)
  }
  if (!active.length) return original ? { ok: true, value: original } : refuse('not_stated')
  const standing = active.filter(change => !active.some(other => governs(other, change)))
  return standing.every(change => same(change.value, standing[0].value))
    ? { ok: true, value: standing[0].value, change: standing[0] } : refuse('conflicting_changes')
}

/** Changes that a later one replaced for good. A replacement that ends lets the earlier change apply again. */
export function supersededChanges(changes: readonly Change[]): ReadonlySet<string> {
  return new Set(changes.filter(change => changes.some(other => governs(other, change) &&
    (other.end_date == null || change.end_date != null && other.end_date >= change.end_date))).map(change => change.id))
}

/** Each day the term could take a new value after `day`. */
export function changeDays(changes: readonly Change[], day: string): string[] {
  const next = (last: string) => {
    if (last >= '9999-12-31') return undefined
    const d = new Date(Date.parse(last) + 86_400_000)
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10)
  }
  return [...new Set(changes.flatMap(({ effective_date, end_date }) => {
    const after = end_date != null && validDay(end_date) ? next(end_date) : undefined
    return [effective_date, ...(after ? [after] : [])]
  }))].filter(item => item > day).sort()
}

/** Covenants on an amount of money, whose limit needs a currency. Every other covenant is a ratio. */
export const isAmountMetric = (metric: string | null | undefined) => metric === 'tangible_net_worth' || metric === 'liquidity'

/** Why a letter and its agreement cannot both be right, in the words a person reads. */
export const contradictions = {
  letter_before_agreement: {
    en: 'The letter is dated before the agreement it changes.', ar: 'تاريخ الخطاب يسبق تاريخ الاتفاقية التي يعدّلها.' },
  clause_of_another_covenant: {
    en: 'The clause the letter cites holds a different covenant.', ar: 'البند الذي يشير إليه الخطاب يتضمّن تعهّدًا آخر.' },
} as const
export type Contradiction = keyof typeof contradictions

export function letterPredates(letter_date: unknown, agreement_date: unknown): Contradiction | undefined {
  return typeof letter_date === 'string' && typeof agreement_date === 'string' && validDay(letter_date) && validDay(agreement_date) &&
    letter_date < agreement_date ? 'letter_before_agreement' : undefined
}

const plain = (clause: string) => clause.toLowerCase().replace(/^clause\s+|\s+/g, '')
/** "5" also cites 5(a) and 5.1. It does not cite 51. */
function citedBy(clauses: readonly string[], clause: string) {
  const held = plain(clause)
  return clauses.map(plain).some(cited => cited && (held === cited || held.startsWith(cited) && /^[(.]/.test(held.slice(cited.length))))
}

/**
 * A letter names one covenant and cites the clause of another. Either the name or the number is wrong.
 * A covenant recorded without its clause proves nothing, so it raises nothing.
 */
export function citesAnotherCovenant(cited: readonly string[], covenant: { metric: string; clause?: string | null },
  covenants: readonly Readonly<{ metric: string; clause?: string | null }>[]): Contradiction | undefined {
  const holds = (row: { clause?: string | null }) => !!row.clause && citedBy(cited, row.clause)
  const elsewhere = covenants.some(row => row.metric !== covenant.metric && holds(row))
  const own = holds(covenant) || covenants.some(row => row.metric === covenant.metric && holds(row))
  return elsewhere && !own ? 'clause_of_another_covenant' : undefined
}
