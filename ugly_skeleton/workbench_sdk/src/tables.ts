/**
 * The typed tables a Suite brings, written out like the migrations of a relational database.
 * Rules:
 * - Each Blueprint object has its own table `<blueprint>.<object>` with real columns. Nothing is generic.
 * - A `one_to_one` or `many_to_one` relationship is a foreign-key column. Only `many_to_many` has a join table.
 * - The Suite package owns its tables. The host only collects the tables of the installed Suites.
 * @module
 */

export type ForeignKey = Readonly<{
  /** Column name on the source table (matches the relationship name). */
  column: string
  cardinality: 'one_to_one' | 'many_to_one'
  /** Target domain table(s). When length > 1, `<column>_type` stores the target table name. */
  targets: readonly string[]
  /** Whether to emit ER diagram links for this FK (omit wide polymorphic pointers). */
  diagramLinks?: boolean
}>

export type DomainTable = Readonly<{
  blueprint: string
  object: string
  table: string
  perUser?: boolean
  stateful?: boolean
  /** Extra index definitions beyond `id, &public_id, data_source_id, accepted_revision_id, trashed_at`. */
  indexes: readonly string[]
  /** Single-target foreign-key columns on this table. */
  fks: readonly ForeignKey[]
}>

export type JoinTable = Readonly<{
  table: string
  sourceTable: string
  relationship: string
  targetTables: readonly string[]
  /** Optional link properties stored directly on the join row. */
  properties?: readonly string[]
}>

/** A Suite's tables. The Suite's own messages name it. */
export type SuiteTables = Readonly<{
  domain: readonly DomainTable[]
  joins: readonly JoinTable[]
}>
