/**
 * Decide, for each field of each proposed record, whether the findings settle into a value or need a person.
 *
 * Rules:
 * - Different values for one field are a conflict. Both are kept for the reviewer and neither is used. (Mosaic)
 * - A field a rule marked as a gap, with no value, is missing. A rule never fills it with a guess.
 * - A gap beside a value, such as a hedged "approximately", sends that value to review.
 * - The same value from several passages settles with all of them as evidence. It counts as stated when any of them states it.
 * - A value whose best confidence is below REVIEW_BELOW is uncertain. Confidence describes the rule's match, not
 *   whether the term is binding.
 * @module
 */
import type { Gap, RecordKey } from '#domain/contracts/candidate'
import type {
  Finding, Provenance, ProposedRecord, ReviewNeed, SettledLink, SettledValue, Stamped,
} from '#domain/engine/proposal'
import type { Span } from '#domain/text/span'

export const REVIEW_BELOW = 0.9
const GAP_ORDER: readonly Gap[] = ['conflict', 'uncertain', 'missing']

const recordId = (record: RecordKey) => record.object + '#' + record.key
const unique = <T>(items: readonly T[], key: (item: T) => string) =>
  [...new Map(items.map(item => [key(item), item])).values()]
const spanKey = (span: Span) => `${span.page}:${span.start}:${span.end}`
const ruleKey = (provenance: Provenance) => `${provenance.context}/${provenance.rule}`

export function applyReviewPolicy(stamped: readonly Stamped[], required: ReadonlySet<string>) {
  const records = new Map<string, { context: string; record: RecordKey; values: SettledValue[]; links: SettledLink[] }>()
  const fields = new Map<string, Stamped[]>()
  for (const row of stamped) {
    const { record, target } = row.candidate
    if (!records.has(recordId(record))) {
      records.set(recordId(record), { context: row.provenance.context, record, values: [], links: [] })
    }
    const field = recordId(record) + '|' + target
    fields.set(field, [...(fields.get(field) ?? []), row])
  }

  const reviews: ReviewNeed[] = []
  for (const rows of fields.values()) {
    const { record, target } = rows[0].candidate
    const findings = new Map<string, Stamped[]>()
    const gaps: Stamped[] = []
    for (const row of rows) {
      const candidate = row.candidate
      if (candidate.kind === 'gap') { gaps.push(row); continue }
      const said = candidate.kind === 'value' ? 'v:' + JSON.stringify(candidate.value) : 'l:' + recordId(candidate.to)
      findings.set(said, [...(findings.get(said) ?? []), row])
    }
    const merged: Finding[] = [...findings.values()].map(group => {
      const first = group[0].candidate
      return {
        ...(first.kind === 'value' ? { value: first.value } : first.kind === 'link' ? { to: first.to } : {}),
        evidence: unique(group.flatMap(row => row.candidate.kind === 'gap' ? [] : [row.candidate.evidence]), spanKey),
        confidence: Math.max(...group.map(row => row.candidate.kind === 'gap' ? 0 : row.candidate.confidence)),
        provenance: unique(group.map(row => row.provenance), ruleKey),
        ...(group.every(row => row.candidate.kind === 'value' && row.candidate.derived) ? { derived: true as const } : {}),
      }
    })
    const flagged = gaps.map(row => row.candidate.kind === 'gap' ? row.candidate.gap : 'missing')
    const gap: Gap | undefined = merged.length > 1 ? 'conflict'
      : flagged.length ? GAP_ORDER.find(kind => flagged.includes(kind) || (kind === 'uncertain' && merged.length > 0))
      : merged[0].confidence < REVIEW_BELOW ? 'uncertain' : undefined
    if (gap) {
      reviews.push({
        record, target, gap, required: required.has(target), findings: merged,
        reasons: [...new Set(gaps.flatMap(row => row.candidate.kind === 'gap' && row.candidate.reason ? [row.candidate.reason] : []))],
        evidence: unique(gaps.flatMap(row => row.candidate.kind === 'gap' && row.candidate.evidence ? [row.candidate.evidence] : []), spanKey),
        provenance: unique(rows.map(row => row.provenance), ruleKey),
      })
      continue
    }
    const [finding] = merged, owner = records.get(recordId(record))!
    const settled = { target, evidence: finding.evidence, confidence: finding.confidence, provenance: finding.provenance,
      ...(finding.derived ? { derived: finding.derived } : {}) }
    if (finding.to) owner.links.push({ ...settled, to: finding.to })
    else owner.values.push({ ...settled, value: finding.value! })
  }
  return { records: [...records.values()] as ProposedRecord[], reviews }
}
