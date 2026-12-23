/**
 * Why a decision refuses when the caller cannot read every fact it depends on.
 * Rules:
 * - It comes before any other reason, so a refusal never describes a record the caller cannot see.
 * @module
 */
import type { ObjectView, Reason, Refused, Rule } from '@a27/ontology-sdk/rules'
import { refuse } from '#domain/refusal'

export const hiddenTerms = {
  key: 'hidden_terms',
  label: { en: 'You cannot see all the records this decision depends on', ar: 'لا يمكنك الاطلاع على كل السجلات التي يعتمد عليها هذا القرار' },
} as const satisfies Reason

/** What to say when facts could not be put together: the caller cannot see them all, or they do not fit. */
export const unreadable = (view: ObjectView, reads: Parameters<ObjectView['covers']>[0], reason: Reason | Rule<never>): Refused =>
  refuse(view.covers(reads) ? reason : hiddenTerms)
