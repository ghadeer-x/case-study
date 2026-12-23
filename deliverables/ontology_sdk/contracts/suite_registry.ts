/**
 * Open-closed module-augmentation seam for Suite object schemas.
 * Individual vertical Suites can register or pass their own `Shapes` map without modifying
 * `@a27/ontology-sdk` core contracts or runtime transport.
 * @module
 */
import type { Shapes } from '#contracts/objects'
import type { BuiltInValueTypes } from '#values/domain_types'

/**
 * Module-augmentation hook for workspaces registering Suite schemas via `declare module`.
 * Empty by default so `@a27/ontology-sdk` remains independent of any concrete vertical Suite.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SuiteSchemaRegistry {}

/** Open-closed registry for custom value types beyond `BuiltInValueTypes`. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SuiteValueTypeRegistry {}

/** Resolved schema map: uses augmented `SuiteSchemaRegistry` entries when present, else generic `Shapes`. */
export type RegisteredSuiteObjects = keyof SuiteSchemaRegistry extends never ? Shapes : SuiteSchemaRegistry

/** Resolved value types map combining built-in platform value types with any registered custom ones. */
export type RegisteredValueTypes = BuiltInValueTypes & SuiteValueTypeRegistry
