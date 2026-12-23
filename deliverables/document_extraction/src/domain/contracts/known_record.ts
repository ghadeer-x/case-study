/**
 * Saved records a document refers to, such as the agreement an amendment letter changes.
 *
 * Rules:
 * - A person names the record. Until then a rule sees none and must not assume anything about it.
 * - The host reads them for the current person, so a rule sees only what that person may read.
 * - The proposal remembers which record it was read beside, so a save against another one is refused. (engine/save_plan.ts)
 * - A rule may compare the document with them. It never proposes one of their values as if the document stated it.
 * @module
 */
export type KnownRecord = Readonly<{
  /** Such as `object:facilities.covenant`. */ object: string
  values: Readonly<Record<string, unknown>>
}>

/** The record a person named, and what the host read of it for them. */
export type ReadBeside = Readonly<{ /** Its record ID. */ record: string; known: readonly KnownRecord[] }>

export type RefersTo = Readonly<{
  /** The relationship a person answers, such as `relationship:facilities.amendment.agreement`. */ relationship: string
  /** The object it names, such as `object:facilities.agreement`. */ object: string
  /** Objects read with it, each with its relationship to it: `object:facilities.covenant` → `agreement`. */
  with: Readonly<Record<string, string>>
}>
