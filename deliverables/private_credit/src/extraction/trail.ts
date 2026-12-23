/**
 * The Facilities trail and how it is read back: one `term_evidence` for every value saved from the document, and one open `review_item`
 * for every term a person left empty.
 *
 * Rules:
 * - Evidence cites the first passage that supports the value, with the document revision it was read from.
 *   It links to the record the value was saved on, so "currency" is known to be facility A's. Without that record there
 *   is nothing to cite, so no evidence is added.
 *   A value the document does not state, such as a start date taken from the letter's, says that it was worked out.
 *   Confidence is stored as a whole percentage. A value with no passage, such as a person's answer, has none.
 * - Every record links to the agreement: the one in this document, or the one an amendment letter amends.
 *   Evidence from a letter also links to that amendment. A review links to the record whose term is empty.
 * - Without an agreement there is nothing to attach the trail to, so nothing is added.
 * @module
 */
import { type Citations, type RecordKey, type Trail, type TrailRecord, type TrailTarget } from '@a27/document-extraction'
import { reasons, type Reason } from '#extraction/reasons'
import { AGREEMENT, LETTER } from '#extraction/records'

const EVIDENCE = 'object:facilities.term_evidence'
const REVIEW = 'object:facilities.review_item'
const issueOf = (given: readonly string[]) => given.map(reason => reasons[reason as Reason].en).join(' ')
const short = (record: RecordKey) => record.object.slice('object:facilities.'.length)

export const facilitiesTrail: Trail = input => {
  const amendment = input.record(LETTER)
  const agreement = input.record(AGREEMENT) ?? input.linkOf(LETTER, 'agreement')
  if (!agreement) return []
  const records: TrailRecord[] = []
  for (const term of input.saved) {
    const [span] = term.evidence
    const saved = input.record(term.record)
    if (!span || !saved) continue
    const links: Record<string, TrailTarget> = { agreement, subject: saved, ...(amendment ? { amendment } : {}) }
    records.push({
      object: EVIDENCE, key: `${short(term.record)}.${term.record.key}.${term.name}`, links,
      values: {
        field: term.name, value: typeof term.value === 'string' ? term.value : term.value.join(', '),
        confidence: Math.round(term.confidence * 100), document_revision: input.revision,
        page: span.page, start_offset: span.start, end_offset: span.end, quote: span.quote,
        ...(term.derived ? { derived: true } : {}),
      },
    })
  }
  for (const term of input.open) {
    const saved = input.record(term.record)
    // A record the agreement expects and the document does not give is named by its object: there is no field to point at.
    const field: { field?: string } = saved && term.asks === 'field' ? { field: term.name } : {}
    records.push({
      object: REVIEW, key: `review.${short(term.record)}.${term.record.key}.${term.name}`,
      links: { agreement, ...(saved ? { subject: saved } : {}) },
      values: {
        title: `${short(term.record)} ${term.record.key}: ${term.name} ${term.gap}`,
        ...field, issue: issueOf(term.reasons) || term.gap, ...(term.found.length ? { found_value: term.found[0] } : {}),
      },
    })
  }
  return records
}

export const facilitiesCitations: Citations = {
  object: EVIDENCE, record: 'subject',
  read({ values: { field, value, confidence, derived, page, start_offset: start, end_offset: end, quote }, links: { subject } }) {
    if (typeof subject !== 'string' || typeof field !== 'string' || typeof value !== 'string' || typeof page !== 'number' ||
        typeof start !== 'number' || typeof end !== 'number' || typeof quote !== 'string') return
    return {
      record: subject, name: field, value, ...(typeof confidence === 'number' ? { confidence } : {}), ...(derived === true ? { derived } : {}),
      span: { page, start, end, quote },
    }
  },
}
