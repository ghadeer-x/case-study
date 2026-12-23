/**
 * The margin, committed amount and maturity date in force on a day, after every letter that changes them.
 * Rules:
 * - The caller must be able to read every change and letter. A partial set can hide the governing one.
 * - A released answer waits for the agreement. Terms under review settle nothing.
 * @module
 */
import type { ObjectView, SuiteRecord } from '@a27/ontology-sdk/rules'
import { validDay, type RecordId } from '@a27/ontology-sdk/values'
import { termInForce, type Change, type TermInForce } from '#domain/contract'

type Agreement = SuiteRecord<'facilities.agreement'>
type Facility = SuiteRecord<'facilities.facility'>
export type Unreleased = 'under_review' | 'before_agreement' | 'incomplete_terms'

/** The agreement, once its terms are final and the day is not before its signature. */
export function releasedOn(view: ObjectView, id: RecordId<'facilities.agreement'> | null | undefined, day: string):
  Readonly<{ ok: true; agreement: Agreement }> | Readonly<{ ok: false; error: Unreleased }> {
  const agreement = view.one('facilities.agreement', id)
  if (!agreement) return { ok: false, error: 'incomplete_terms' }
  if (agreement.state !== 'ready' || view.all('facilities.review_item').some(row =>
    row.links.agreement === agreement.id && row.state !== 'closed')) return { ok: false, error: 'under_review' }
  const signed = agreement.values.agreement_date
  if (!agreement.values.document_revision || !signed || !validDay(signed)) return { ok: false, error: 'incomplete_terms' }
  return day < signed ? { ok: false, error: 'before_agreement' } : { ok: true, agreement }
}

const newValue = { margin: 'margin_bps', commitment: 'commitment_amount', maturity: 'maturity_date' } as const

/** Every recorded change of one term. A date or value that cannot be read is kept empty, so it withholds the answer. */
export function changesOf(view: ObjectView, term: keyof typeof newValue, id: string): Change[] {
  const target = term === 'margin' ? 'pricing_term' : 'facility'
  return view.all('facilities.term_change').filter(row => row.values.changed_term === term && row.links[target] === id).map(row => {
    const letter = view.one('facilities.amendment', row.links.amendment)
    // A change with no period of its own follows its letter. An unreadable date is not a missing one.
    const period = row.values.effective_date === null ? letter?.values : row.values
    return {
      id: row.id, value: row.values[newValue[term]] ?? '', effective_date: period?.effective_date ?? '',
      // An unreadable end is not an open one.
      end_date: period?.end_date === undefined ? '' : period.end_date,
      letter_date: letter?.values.letter_date ?? '',
    }
  })
}

export function maturityOn(view: ObjectView, { id, values }: Facility, day: string): TermInForce {
  if (values.maturity_date === undefined) return { ok: false, error: 'incomplete_terms' }
  return termInForce(values.maturity_date, changesOf(view, 'maturity', id), day)
}

export const commitmentOn = (view: ObjectView, { id, values }: Facility, day: string): TermInForce =>
  termInForce(values.commitment_amount ?? null, changesOf(view, 'commitment', id), day)
