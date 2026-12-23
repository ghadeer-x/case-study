/** The active members of one blueprint in a release, for a reader that has no database. @module */
import type { SuiteRelease } from '#release/compiled_suite'
import { recordRequirements, type DeclaredObject } from '#release/record_requirements'

type Objects = Readonly<Record<string, DeclaredObject & Readonly<{ properties?: Readonly<Record<string, Readonly<{ type: string }>>> }>>>

/** Every member's permanent ID by its qualified name, each property's type by its permanent ID, and what a record needs. */
export function blueprintMembers({ suite, manifest: { ids } }: SuiteRelease, blueprintId: string) {
  const definition = suite.definitions.find(row => row.kind === 'blueprint' && ids['blueprint:' + row.name] === blueprintId)
  if (!definition) return
  const members = Object.entries(ids).filter(([key]) => key.split(':')[1]?.startsWith(definition.name + '.'))
  const objects = (definition.data.objects ?? {}) as Objects
  const propertyTypes = Object.entries(objects).flatMap(([object, { properties = {} }]) =>
    Object.entries(properties).map(([field, { type }]) => [ids[`property:${definition.name}.${object}.${field}`], type]))
  return { ids: Object.fromEntries(members), propertyTypes: Object.fromEntries(propertyTypes) as Record<string, string>,
    ...recordRequirements(definition.name, objects) }
}
