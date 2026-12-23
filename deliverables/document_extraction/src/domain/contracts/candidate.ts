/**
 * What an extractor or resolver proposes: a value, a link or a gap, always tied to a proposed record.
 *
 * Rules:
 * - A candidate never carries its own provenance. The engine stamps the extractor key and version, so a rule cannot
 *   claim to be another. (doc/document_extraction_plan.md)
 * - A gap is a candidate too. A missing, conflicting or uncertain term becomes a review item, never a guess.
 * - A value a rule works out, such as a start date taken from the date of a letter, says so. A stated value never does.
 * - A gap may target an object, such as `object:facilities.covenant`: the document gives one that no rule could read.
 * @module
 */
import type { Span } from '#domain/text/span'

/** A record the proposal will create, named within this document: for example Facility "A". */
export type RecordKey = Readonly<{ object: string; key: string }>

export type Gap = 'missing' | 'conflict' | 'uncertain'

export type Candidate =
  | Readonly<{ kind: 'value'; record: RecordKey; target: string; value: string | readonly string[]; evidence: Span; confidence: number
    /** The document does not state the value. It was worked out from the passage. */ derived?: true }>
  | Readonly<{ kind: 'link'; record: RecordKey; target: string; to: RecordKey; evidence: Span; confidence: number }>
  | Readonly<{ kind: 'gap'; record: RecordKey; target: string; gap: Gap; evidence?: Span
    /** Why a person must decide, from the context's `reasons`. */ reason?: string }>
