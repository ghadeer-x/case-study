/** A proposal as a reviewer reads it: values with quotes and rules, then everything needing attention. @module */
import { type RecordKey, type Proposal } from '@a27/document-extraction'

export function summary(proposal: Proposal) {
  const id = (key: RecordKey) => key.object.replace('object:facilities.', '') + ' ' + key.key
  const field = (target: string) => target.split('.').at(-1)
  return {
    records: Object.fromEntries(proposal.records.map(row => [id(row.record), {
      ...Object.fromEntries(row.values.map(item => [field(item.target),
        `${JSON.stringify(item.value)} ← ${item.evidence.map(span => '“' + span.quote + '”').join(' + ')} · ${item.provenance.map(p => p.rule).join(', ')}`])),
      ...Object.fromEntries(row.links.map(item => [field(item.target), '→ ' + id(item.to)])),
    }])),
    reviews: proposal.reviews.map(row => ({ record: id(row.record), field: field(row.target), gap: row.gap,
      found: row.findings.map(item => `${JSON.stringify(item.value ?? item.to)} ← ${item.evidence.map(span => '“' + span.quote + '”').join(' + ')} (${item.confidence})`) })),
    rejected: proposal.rejected.map(row => [row.provenance.rule, row.error.code.replace('document_extraction__errors__', ''), row.clause ?? null, row.target ?? null]),
    withdrawn: proposal.withdrawn.map(row => `${row.provenance.rule} by ${row.by.rule}: ${field(row.target)}`),
    skipped: proposal.skipped.map(row => [row.context, row.error.code.replace('document_extraction__errors__', '')]),
  }
}

