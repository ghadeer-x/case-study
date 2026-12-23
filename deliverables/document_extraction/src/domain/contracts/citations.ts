/**
 * How a context reads its saved evidence back: which value a record supports, and the passage it cites.
 *
 * Rules:
 * - It is the reverse of the context's trail, and reads one saved record at a time. (contracts/trail.ts)
 * - The object is linked to the imported file through the context's `saving.sourceLink`, so a citation always leads to a
 *   file the person may open.
 * - Return nothing for a record without a complete passage. A host never guesses one.
 * @module
 */
import type { Span } from '#domain/text/span'

export type Citation = Readonly<{
  /** The ID of the record the value was saved on. The host looks up what it is and what it is called. */
  record: string
  /** The property or relationship the value fills, such as `currency`. */ name: string
  value: string
  /** Whole percent. */ confidence?: number
  /** Worked out from the passage, not stated in it. */ derived?: true
  span: Span
}>

export type Citations = Readonly<{
  /** The object that holds one citation, such as `object:facilities.term_evidence`. */ object: string
  /** Its link to the record the value was saved on, such as `subject`. */ record: string
  /** Read one saved record: its values by property name, and its links. A value the person may not read is absent. */
  read(saved: Readonly<{ values: Readonly<Record<string, unknown>>; links: Readonly<Record<string, unknown>> }>): Citation | undefined
}>
