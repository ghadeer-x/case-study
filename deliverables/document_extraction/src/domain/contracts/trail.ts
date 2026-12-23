/**
 * What a context saves beside the records themselves: where each value came from, and what is still open.
 *
 * Rules:
 * - A trail is a pure function of the reviewed proposal. It reads nothing and decides nothing about values.
 * - It creates records in its own blueprint only, each through that object's creating Action, in the same batch.
 * - A trail links only to targets the save plan hands it, so it cannot point at a record nobody chose.
 * @module
 */
import type { Gap, RecordKey } from '#domain/contracts/candidate'
import type { Span } from '#domain/text/span'

/** A record the batch will hold: one being proposed, or an existing one a person chose. Opaque to the trail. */
export type TrailTarget = Readonly<{ target: string }>

/** A value saved from the document, with the passages that support it. */
export type SavedTerm = Readonly<{
  record: RecordKey; name: string; value: string | readonly string[]; evidence: readonly Span[]; confidence: number
  /** Worked out from the passages, not stated in them. */ derived?: true
}>

/** A term a person left empty during review: a field of the record, or a whole record the blueprint expects beside it. */
export type OpenTerm = Readonly<{ record: RecordKey; name: string; asks: 'field' | 'record'; gap: Gap; found: readonly string[]
  /** From the context's `reasons`. */ reasons: readonly string[] }>

export type TrailInput = Readonly<{
  revision: string
  saved: readonly SavedTerm[]
  open: readonly OpenTerm[]
  /** The proposed record itself, as a link target. */
  record(record: RecordKey): TrailTarget | undefined
  /** The record a proposed record links to through one of its relationships, by relationship name. */
  linkOf(record: RecordKey, relationship: string): TrailTarget | undefined
}>

export type TrailRecord = Readonly<{
  object: string
  /** Unique within one trail, for refusals and results. */ key: string
  values: Readonly<Record<string, string | number | boolean | readonly string[]>>
  links: Readonly<Record<string, TrailTarget>>
}>

export type Trail = (input: TrailInput) => readonly TrailRecord[]
