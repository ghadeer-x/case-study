/**
 * What a record of each object must hold, and which records should exist beside it.
 *
 * Rules:
 * - A property or relationship is required unless the Suite marks it optional or gives it a default.
 * - `expects` states what is usual, not what is allowed. A record without its expected records is valid, but a
 *   reader that finds none has to ask a person.
 * @module
 */
type Member = Readonly<{ optional?: boolean; default?: unknown }>
export type DeclaredObject = Readonly<{
  properties?: Readonly<Record<string, Member>>; relationships?: Readonly<Record<string, Member>>; expects?: readonly string[]
}>

export type RecordRequirements = Readonly<{
  /** Required members by object, such as `object:facilities.agreement` → `property:facilities.agreement.title`. */
  required: Readonly<Record<string, readonly string[]>>
  /** Expected objects by object, such as `object:facilities.agreement` → `object:facilities.covenant`. */
  expected: Readonly<Record<string, readonly string[]>>
}>

export function recordRequirements(blueprint: string, objects: Readonly<Record<string, DeclaredObject>>): RecordRequirements {
  const names = (kind: string, object: string, members: Readonly<Record<string, Member>> = {}) =>
    Object.entries(members).filter(([, { optional, default: start }]) => !optional && start === undefined)
      .map(([name]) => `${kind}:${blueprint}.${object}.${name}`)
  const rows = Object.entries(objects)
  return {
    required: Object.fromEntries(rows.map(([object, { properties, relationships }]) =>
      [`object:${blueprint}.${object}`, [...names('property', object, properties), ...names('relationship', object, relationships)]])),
    expected: Object.fromEntries(rows.flatMap(([object, { expects }]) =>
      expects ? [[`object:${blueprint}.${object}`, expects.map(name => `object:${blueprint}.${name}`)]] : [])),
  }
}
