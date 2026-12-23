/** Evidence quotes a passage whose offsets start at zero and never end before they start. Only code could break it. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'
import { validEvidenceRange } from '#domain/terms'

export const evidenceRange: Rule<Change<'facilities.term_evidence'>> = {
  key: 'evidence_range',
  words: null,
  holds: ({ proposed: { values } }) => validEvidenceRange(values.start_offset, values.end_offset),
}
