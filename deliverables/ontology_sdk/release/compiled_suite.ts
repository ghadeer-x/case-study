/** Data shared by Suite authoring and runtime consumers, independent of storage and parsing. @module */
import type { DefinitionGraph } from '#release/definition_graph'
export type { DefinitionNode, DefinitionEdge, DefinitionGraph } from '#release/definition_graph'
export { blueprintMembers } from '#release/blueprint_members'
export { recordRequirements, type RecordRequirements } from '#release/record_requirements'
export { intrinsicFields, intrinsicFieldType, interfaceValueType, validInterfaceField } from '#release/interface_field'
export { isRelationshipCardinality, type RelationshipCardinality } from '#release/relationship'
export type {
  ChangeRule,
  GroupRule,
  ObjectRules,
  PropertyRule,
  RelationshipRule,
  ScalarDefault,
  StateRule,
} from '#release/object_rules'

export type DefinitionValue = string | number | boolean | null | readonly DefinitionValue[] |
  { readonly [key: string]: DefinitionValue }

export type CompiledDefinition = Readonly<{
  path: string
  kind: 'shared' | 'blueprint' | 'module' | 'application'
  name: string
  format: 1
  data: Readonly<Record<string, DefinitionValue>>
}>

export type CompiledSuite = Readonly<{
  definitions: readonly CompiledDefinition[]
  catalogs: readonly Readonly<{
    suite: string
    locale: 'en' | 'ar'
    messages: Readonly<Record<string, string>>
  }>[]
  graph: DefinitionGraph
}>

/** A compiled catalog with explicit release identities, effective versions and installation IDs. */
export type SuiteRelease = Readonly<{
  suite: CompiledSuite
  manifest: Readonly<{
    ids: Readonly<Record<string, string>>
    versions: Readonly<Record<string, number>>
    installations: Readonly<Record<string, string>>
  }>
}>
