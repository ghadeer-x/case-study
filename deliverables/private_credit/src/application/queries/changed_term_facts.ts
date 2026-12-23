/**
 * Which margin, committed amount or maturity date applies on a day, with the letter that set it.
 * Rules:
 * - Only a released agreement gives an answer. Its original terms stay as signed, beside every change.
 * - An answer names each record behind it: the change and its letter when one applies, the term and the agreement.
 * @module
 */
import type { ObjectFact, ObjectView } from '@a27/ontology-sdk/rules'
import type { RecordId } from '@a27/ontology-sdk/values'
import { termInForce, type NoTerm, type TermInForce } from '#domain/contract'
import { changedTermReads } from '#policies/changed_terms'
import { unreleasedReasons } from '#policies/reasons'
import { changesOf, commitmentOn, maturityOn, releasedOn, type Unreleased } from '#application/queries/changed_terms'

type Unknown = Unreleased | NoTerm
const reasons = {
  ...unreleasedReasons,
  not_stated: { en: 'The documents do not state this term', ar: 'لا تذكر المستندات هذا الشرط' },
  conflicting_changes: { en: 'The letters set different values for this date', ar: 'تحدد خطابات التعديل قيماً مختلفة لهذا التاريخ' },
} as const
const inputs = { on: { type: 'date', label: { en: 'Date', ar: 'التاريخ' },
  meaning: { en: 'The day to check.', ar: 'اليوم المطلوب التحقق منه.' } } } as const
const reads = {
  ...changedTermReads,
  'facilities.agreement': ['agreement_date', 'document_revision', 'state'],
  'facilities.review_item': ['agreement', 'state'],
}

function settled(view: ObjectView, agreementId: RecordId<'facilities.agreement'> | null | undefined, record: string, day: string, term: () => TermInForce) {
  const released = releasedOn(view, agreementId, day)
  if (!released.ok) return { answered: false, reason: released.error } as const
  const found = term()
  if (!found.ok) return { answered: false, reason: found.error } as const
  const change = view.one('facilities.term_change', found.change?.id)
  const letter = view.one('facilities.amendment', change?.links.amendment)
  return { answered: true, value: found.value, evidence: [change?.id, letter?.id, record, released.agreement.id].flatMap(id => id ?? []) } as const
}

const margin = { margin_bps: 'facilities.pricing_term.margin_bps' } as const
export const marginOnDate: ObjectFact<'facilities.pricing_term', typeof margin, Unknown> = {
  name: 'margin_on_date', label: { en: 'Margin on a date', ar: 'الهامش في تاريخ محدد' },
  meaning: {
    en: 'The margin on that day, after every signed amendment. A step-down that depends on a condition is not applied.',
    ar: 'الهامش في ذلك اليوم بعد احتساب كل التعديلات الموقّعة، ولا يشمل أي تخفيض معلّق على شرط.',
  },
  inputs, returns: margin, reasons, reads: { ...reads, 'facilities.pricing_term': ['agreement', 'margin_bps'] },
  answer(view, price, { on }) {
    const found = settled(view, price.links.agreement, price.id, on, () =>
      termInForce(price.values.margin_bps ?? null, changesOf(view, 'margin', price.id), on))
    return found.answered ? { answered: true, values: { margin_bps: found.value as `${number}` }, evidence: found.evidence } : found
  },
}

const commitment = { commitment_amount: 'facilities.facility.commitment_amount', currency: 'facilities.facility.currency' } as const
export const commitmentOnDate: ObjectFact<'facilities.facility', typeof commitment, Unknown> = {
  name: 'commitment_on_date', label: { en: 'Committed amount on a date', ar: 'مبلغ الالتزام في تاريخ محدد' },
  meaning: {
    en: 'The amount committed under the facility on that day, after every signed amendment.',
    ar: 'المبلغ الملتزم به في التسهيل في ذلك اليوم بعد احتساب كل التعديلات الموقّعة.',
  },
  inputs, returns: commitment, reasons, reads: { ...reads, 'facilities.facility': ['agreement', 'commitment_amount', 'currency'] },
  answer(view, facility, { on }) {
    const { currency } = facility.values
    const found = settled(view, facility.links.agreement, facility.id, on, () => commitmentOn(view, facility, on))
    if (!found.answered) return found
    return currency ? { answered: true, values: { commitment_amount: found.value as `${number}`, currency }, evidence: found.evidence }
      : { answered: false, reason: 'incomplete_terms' }
  },
}

const maturity = { maturity_date: 'facilities.facility.maturity_date' } as const
export const maturityOnDate: ObjectFact<'facilities.facility', typeof maturity, Unknown> = {
  name: 'maturity_on_date', label: { en: 'Maturity date in force on a date', ar: 'تاريخ الاستحقاق الساري في تاريخ محدد' },
  meaning: {
    en: 'The maturity date that applied on that day, after every signed amendment.',
    ar: 'تاريخ الاستحقاق المعمول به في ذلك اليوم بعد احتساب كل التعديلات الموقّعة.',
  },
  inputs, returns: maturity, reasons, reads: { ...reads, 'facilities.facility': ['agreement', 'maturity_date'] },
  answer(view, facility, { on }) {
    const found = settled(view, facility.links.agreement, facility.id, on, () => maturityOn(view, facility, on))
    return found.answered ? { answered: true, values: { maturity_date: found.value }, evidence: found.evidence } : found
  },
}
