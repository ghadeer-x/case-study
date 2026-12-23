/**
 * Why the terms on a date cannot be named, in words a person can act on. Questions about a date and the Actions that
 * read the same terms share them. Every other refusal is named by its rule. (domain/rules, application/aggregates)
 * @module
 */
import type { Reason, Refused } from '@a27/ontology-sdk/rules'
import { incompleteLedger } from '#policies/servicing/ledger_reads'

type Words = Readonly<Record<string, Reason['label']>>

/** Why no term of an agreement can be named, whatever the term. */
export const unreleasedReasons = {
  under_review: { en: 'The agreement terms are still under review', ar: 'شروط الاتفاقية لا تزال قيد المراجعة' },
  before_agreement: { en: 'The date is before the agreement was signed', ar: 'التاريخ يسبق توقيع الاتفاقية' },
  incomplete_terms: { en: 'The recorded terms are incomplete', ar: 'الشروط المسجّلة غير مكتملة' },
} as const satisfies Words

export const limitReasons = {
  ...unreleasedReasons,
  no_limit: { en: 'No limit applies on this date', ar: 'لا يوجد حدّ سارٍ في هذا التاريخ' },
  conflicting_limits: { en: 'More than one limit applies on this date', ar: 'يوجد أكثر من حدّ سارٍ في هذا التاريخ' },
} as const satisfies Words

export const ledgerReasons = { incomplete_ledger: incompleteLedger.label } as const satisfies Words

/** The refusal when the terms on a date cannot be named. */
export const because = (key: keyof typeof limitReasons): Refused =>
  ({ ok: false, error: 'invalid', reasons: [{ key, label: limitReasons[key] }] })
