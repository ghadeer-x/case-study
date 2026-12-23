/**
 * Canonical compiled blueprint object rule shapes shared between `@a27/suites` code generation
 * and runtime record validation/execution in the host.
 * @module
 */
export type ScalarDefault = string | boolean | number

export type PropertyRule = {
  type: string
  optional?: boolean
  unit?: string
  pii?: string
  default?: ScalarDefault
  choices?: Record<string, unknown>
  many?: boolean
  /** For a `field_ref`: the link whose record the value names a field of. */
  of?: string
}

export type RelationshipRule = {
  target?: string | string[]
  target_interface?: string
  cardinality: string
  inverse?: string
  optional?: boolean
  object?: string
  actions?: string[]
  aggregate?: boolean
}

export type ChangeRule = {
  /** Actions that bring this one with them. Nobody can ask for it directly. */
  requires_action?: string | string[]
  from?: string | string[]
  to?: string | string[]
  writes?: string[]
  /** Fields a policy calculates. Nobody can type them. */
  derives?: string[]
}

export type StateRule = {
  locks?: string[]
  required?: string[]
}

/** `type` names the value type. Every other key names one of its parts and gives the field that holds it. */
export type GroupRule = { type: string } & Record<string, string>

export type ObjectRules = {
  per_user?: boolean
  read_permissions?: string[]
  implements?: string[]
  work?: { assignee?: string; due?: string; date?: string }
  properties?: Record<string, PropertyRule>
  relationships?: Record<string, RelationshipRule>
  actions?: Record<string, ChangeRule>
  states?: Record<string, StateRule>
  /** Fields that together hold one value of a value type, such as an amount and a currency as money. */
  groups?: Record<string, GroupRule>
  /** Objects a record usually has at least one of. Nothing refuses a record without them. */
  expects?: string[]
}
