/**
 * The released limit of one covenant on one day, for a covenant test and for anyone who asks.
 * Rules:
 * - Terms under review name no limit. A draft amendment could still replace the one on record.
 * - The caller must be able to read every limit and amendment. A partial set can hide the governing one.
 * @module
 */
import type { ObjectView, SuiteRecord } from '@a27/ontology-sdk/rules'
import { compareDecimals, isDecimal } from '@a27/ontology-sdk/values'
import { effectiveLimit, type Limit, type NoLimit } from '#domain/covenants'
import type { Period } from '#domain/period'
import { releasedOn, type Unreleased } from '#application/queries/changed_terms'

type Covenant = SuiteRecord<'facilities.covenant'>
type Agreement = SuiteRecord<'facilities.agreement'>
export type Unsettled = NoLimit | Unreleased
type InForce = Readonly<{ ok: true; agreement: Agreement; limit: Limit }> | Readonly<{ ok: false; error: Unsettled }>

const refuse = (error: Unsettled): InForce => ({ ok: false, error })

function period({ effective_date, end_date, test_dates }: Partial<Period>): Period | undefined {
  if (effective_date !== undefined && end_date !== undefined && test_dates !== undefined) return { effective_date, end_date, test_dates }
}

export function limitInForce(view: ObjectView, covenant: Covenant, day: string): InForce {
  const released = releasedOn(view, covenant.links.agreement, day)
  if (!released.ok) return released
  const { agreement } = released
  const limits: Limit[] = []
  for (const row of view.all('facilities.covenant_limit')) {
    if (row.links.covenant !== covenant.id) continue
    const { amendment, overrides } = row.links
    const own = period(row.values)
    const letter = view.one('facilities.amendment', amendment)
    const replaced = letter && period(letter.values)
    if (!own || !row.values.threshold || overrides === undefined || amendment === undefined ||
        amendment !== null && (!replaced || letter?.links.agreement !== agreement.id || !letter.values.document_revision)) {
      return refuse('incomplete_terms')
    }
    limits.push({ id: row.id, threshold: row.values.threshold, overrides, amendment: replaced, ...own })
  }
  const selected = effectiveLimit(limits, day)
  return selected.ok ? { ok: true, agreement, limit: selected.value } : selected
}

/**
 * The passage that states a limit, in the signed agreement or in the letter that changed it.
 * Only evidence linked to this limit counts. Two such passages disagree, so neither is offered as proof.
 */
export function limitPassage(view: ObjectView, covenant: Covenant, agreement: Agreement, limit: SuiteRecord<'facilities.covenant_limit'>) {
  const { amendment } = limit.links
  const letter = view.one('facilities.amendment', amendment)
  const revision = (letter ?? agreement).values.document_revision
  const passages = view.all('facilities.term_evidence').filter(({ values, links }) => {
    const { field, value } = values
    // Evidence names the very limit it supports.
    return links.subject === limit.id && links.agreement === agreement.id && links.amendment === amendment && field === 'threshold' &&
      !!revision && values.document_revision === revision && !!values.quote && isDecimal(value) && isDecimal(limit.values.threshold) &&
      compareDecimals(value, limit.values.threshold) === 0
  })
  return passages.length === 1 ? { letter, passage: passages[0] } : { letter }
}
