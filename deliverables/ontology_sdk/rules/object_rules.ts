/**
 * Business rules an area writes about its own objects, in the names the Suites declare.
 *
 * Rules:
 * - A rule receives authorized objects only. It cannot read a record, a grant or a store.
 * - It narrows what the Suite already allows. It can never widen it.
 * - Each governed Action is carried out by one command, and each object is bound by its generated object. (bindings.ts)
 * - Presentation concerns (form narrowing, titles, reports) live separately in `object_presentation.ts`.
 * - A renamed field or a changed type fails to compile here, before it can switch a rule off.
 * @module
 */
import type { Result } from '#contracts/ontology_reader'
import type { FactInputType, Shapes, TypedRecord } from '#contracts/objects'
import type { SuiteObjects, SuiteValueTypes } from '#generated/suite_objects'
import type { PolicyText } from '#rules/action_policy'
import type { CalendarDay, CurrencyCode, RecordId } from '#values/domain_types'

export type ObjectName<S extends Shapes = SuiteObjects> = Extract<keyof S, `${string}.${string}`>
export type SuiteRecord<K extends ObjectName<S>, S extends Shapes = SuiteObjects> = TypedRecord<S, K>

type Groups<K extends ObjectName> = SuiteObjects[K] extends { groups: infer G } ? G : Record<never, never>
type ContractLinks<K extends ObjectName> = SuiteObjects[K]['links']
/** A value that several fields of one object hold together, such as the `principal` money of a drawdown. */
export type ObjectValue<K extends ObjectName, G extends keyof Groups<K>> =
  Groups<K>[G] extends { type: infer T extends keyof SuiteValueTypes } ? SuiteValueTypes[T] : never
type Properties<K extends ObjectName> = SuiteObjects[K]['properties']
type GroupFields<K extends ObjectName, G extends keyof Groups<K>> =
  Groups<K>[G] extends { parts: infer P } ? Extract<P[keyof P], keyof Properties<K>> : never
/**
 * What a class for one object implements: one whole record in the names and types the Suite declares, with each group of
 * fields also as its value. A group of optional fields may be empty. An object without states has no `state`.
 * A class may narrow a type, such as a link it requires, and holds the object's rules as methods.
 * A renamed field, a changed type or a new group fails to compile in every class that implements it.
 */
export type ObjectContract<K extends ObjectName> = Readonly<
  { id: RecordId<K> } &
  ([SuiteObjects[K]['states']] extends [never] ? unknown : { state: SuiteObjects[K]['states'] }) &
  Properties<K> &
  { [L in keyof ContractLinks<K>]: ContractLinks<K>[L] extends { to: infer T extends string; many: infer M }
    ? M extends true ? RecordId<T>[] : RecordId<T> | null : never } &
  { [G in keyof Groups<K>]: ObjectValue<K, G> | (null extends Properties<K>[GroupFields<K, G>] ? null : never) }>
/** The fields and links as they would be after the Action. `id` is empty for a new record. */
export type Proposed<K extends ObjectName> = Pick<SuiteRecord<K>, 'id' | 'values' | 'links'>
type LinkName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['links'], string>
type FieldName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['properties'], string>
type ActionName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['actions'], string>

/** Every object the caller may read in one installation, from one transaction. */
export interface ObjectView {
  readonly suite: string
  readonly module: string
  all<K extends ObjectName>(object: K): readonly SuiteRecord<K>[]
  one<K extends ObjectName>(object: K, id: RecordId<K> | null | undefined): SuiteRecord<K> | undefined
  /** The visible name of any record. */ title(id: string): string | undefined
  /** The record this one belongs to, through the link its Suite marks `contains`. Nothing when it belongs to none it may read. */
  container(id: string): Readonly<{ object: ObjectName; id: string }> | undefined
  /**
   * Whether the caller may read every record of the object and each field. Omit the fields to ask for all of them.
   * A total over a visible subset is never a total, so a calculation asks this first.
   */
  complete<K extends ObjectName>(object: K, fields?: readonly FieldName<K>[]): boolean
  /** The same question for the facts a policy declares. Links and states need only the object. */
  covers(reads: Readonly<Record<string, readonly string[]>>): boolean
  /** Whether the caller's grants allow the Action on every record, with each link it writes. */
  permits<K extends ObjectName>(object: K, action: ActionName<K>): boolean
}

/** One more record changed by the same Action. The Suite names the Actions it may follow with `requires_action`. */
export type LinkedChange = Readonly<{
  object: ObjectName; id: string; action: string
  /** The state it must reach. */ to?: string
  values?: Readonly<Record<string, string | number | boolean>>
  /** The record that justifies the change, kept in the receipt. */ evidence?: string
}>

/** One more record created by the same Action, such as the review of a contradiction it brings. Links are values too. */
export type LinkedRecord = Readonly<{
  object: ObjectName; creates: true; action: string
  values: Readonly<Record<string, string | number | boolean>>
}>

/** Structural contract matching `@a27/business-rules` `RuleVersion` without coupling the SDK to the evaluator. */
export type PublishedRuleVersion = Readonly<{
  id: string
  version: number
  mode: 'none' | 'rules'
  rules: readonly Readonly<{
    id: string
    key: string
    position: number
    fact: string
    operator: 'minimum' | 'maximum'
    value: number | Readonly<{ amount: string; currency: CurrencyCode }>
    when?: Readonly<{ fact: string; is: string }>
  }>[]
  contract: Readonly<{
    action: string
    facts: readonly (Readonly<{ id: string; source: string; version: number }> & (
      | Readonly<{ type: 'money'; currency: CurrencyCode }>
      | Readonly<{ type: 'integer'; unit: string }>
      | Readonly<{ type: 'choice'; choices: readonly string[] }>
    ))[]
  }>
  semantics: number
  ruleIds: readonly string[]
}>

export type AssignedRule<Published = PublishedRuleVersion> = Readonly<{
  id: string
  version: number
  from: string
  published: Published
}>

export type RuleScope<K extends ObjectName> = Readonly<{
  view: ObjectView
  action: ActionName<K>
  current: SuiteRecord<K> | undefined
  /** The actor ID from the authenticated session. A delegated agent acts under its user's ID. */
  actor: string
  /** True only when a person acts directly. */
  human: boolean
  /** True when the host enforces tenant business-rule assignments in this workspace. */
  rulesEnabled?: boolean
  /** True when the caller is permitted to view rule identities and versions on refusals. */
  canReadRules?: boolean
  /** Resolve the assigned published rule version for one subject on a calendar date inside the active transaction. */
  assignedRule?(subjectId: string, on: string): AssignedRule | undefined
  /** Every other visible object of this kind. */ others(): readonly SuiteRecord<K>[]
  /** Check a linked change against its own grants and lifecycle without making it. */
  check(change: LinkedChange): Result<void>
  /**
   * Whether no other record still in effect holds the same value in every one of these fields or links.
   * A proposal that leaves any of them empty never clashes. A closed record no longer takes the place.
   * Nothing when the caller cannot see every record, because "already taken" would describe one they cannot read.
   */
  unique(proposed: Proposed<K>, fields: readonly (FieldName<K> | LinkName<K>)[]): boolean | undefined
  /**
   * Whether following this link from the proposed record, link after link, never comes back to it.
   * Two branches may share an ancestor. Nothing when the chain cannot be followed in full.
   */
  acyclic(proposed: Proposed<K>, link: LinkName<K>): boolean | undefined
}>

/** Calculated fields and links, with the inputs to keep in the receipt when they must be shown again unchanged. */
export type Calculated<K extends ObjectName> = Readonly<{
  values: { [F in FieldName<K>]?: SuiteObjects[K]['properties'][F] } & { [L in LinkName<K>]?: string | string[] }
  evidence?: Readonly<Record<string, unknown>>
}>

/** The atomic outcome of one Action's command: optional derived values, receipt evidence, and linked effect. */
export type ActionOutcome<K extends ObjectName> = Readonly<{
  values?: Calculated<K>['values']
  evidence?: Readonly<Record<string, unknown>>
  effect?: LinkedChange | LinkedRecord
}>

/** A field a Suite declares, such as `facilities.covenant_limit.threshold`. */
export type FieldPath = { [K in ObjectName]: `${K}.${FieldName<K>}` }[ObjectName]
type ValueAt<P> = { [K in ObjectName]: P extends `${K}.${infer F extends FieldName<K>}`
  ? SuiteObjects[K]['properties'][F] : never }[ObjectName]

/** One typed parameter of an agent-callable ObjectFact. */
export type FactInputSpec = Readonly<{
  type: FactInputType
  /** Suite object name when `type` is `'record'`. */
  object?: ObjectName
  optional?: true
  label: PolicyText
  meaning: PolicyText
}>

type DateInputSpec = Readonly<{ type: 'date'; label: PolicyText; meaning: PolicyText }>

type FactScalar<S extends FactInputSpec> =
  S['type'] extends 'date' ? CalendarDay :
  S['type'] extends 'decimal' ? `${number}` :
  S['type'] extends 'integer' ? number :
  S['type'] extends 'boolean' ? boolean :
  S['type'] extends 'record' ? (S['object'] extends ObjectName ? RecordId<S['object']> : string) :
  string

export type FactInputValues<I extends Readonly<Record<string, FactInputSpec>>> =
  { readonly [K in keyof I as [I[K]['optional']] extends [true] ? never : K]: FactScalar<I[K]> } &
  { readonly [K in keyof I as [I[K]['optional']] extends [true] ? K : never]?: FactScalar<I[K]> }

type FactAnswerResult<R extends Readonly<Record<string, FieldPath>>, N extends string> =
  Readonly<{ answered: true; values: { readonly [F in keyof R]: ValueAt<R[F]> }; /** Record IDs. */ evidence: readonly string[] }> |
  Readonly<{ answered: false; reason: N }>

type FactBase<I extends Readonly<Record<string, FactInputSpec>>, R extends Readonly<Record<string, FieldPath>>, N extends string> = Readonly<{
  name: string; label: PolicyText; meaning: PolicyText
  inputs: I
  returns: R
  /** Why it may stay unanswered. */ reasons: Readonly<Record<N, PolicyText>>
  /** Facts the caller must be able to read in full. Without them the question is not offered. */
  reads: Readonly<Record<string, readonly string[]>>
}>

/** A question about one specific record of `K`. */
export type RecordFact<
  K extends ObjectName,
  R extends Readonly<Record<string, FieldPath>> = Readonly<Record<string, FieldPath>>,
  N extends string = string,
  I extends Readonly<Record<string, FactInputSpec>> = Readonly<Record<string, DateInputSpec>>,
> = FactBase<I, R, N> & Readonly<{
  scope?: 'record'
  answer(view: ObjectView, record: SuiteRecord<K>, inputs: FactInputValues<I>): FactAnswerResult<R, N>
}>

/** A question about the visible collection of `K` as a whole (no single record ID). */
export type CollectionFact<
  R extends Readonly<Record<string, FieldPath>> = Readonly<Record<string, FieldPath>>,
  N extends string = string,
  I extends Readonly<Record<string, FactInputSpec>> = Readonly<Record<string, DateInputSpec>>,
> = FactBase<I, R, N> & Readonly<{
  scope: 'collection'
  answer(view: ObjectView, inputs: FactInputValues<I>): FactAnswerResult<R, N>
}>

/**
 * A question about an object (or its collection) that the area answers from the records, without changing any.
 * Its values are fields the Suite declares, so the Suite supplies their labels, meanings and types.
 */
export type ObjectFact<
  K extends ObjectName,
  R extends Readonly<Record<string, FieldPath>> = Readonly<Record<string, FieldPath>>,
  N extends string = string,
  I extends Readonly<Record<string, FactInputSpec>> = Readonly<Record<string, DateInputSpec>>,
> = RecordFact<K, R, N, I> | CollectionFact<R, N, I>

export type AnyObjectFact<K extends ObjectName> =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (FactBase<Readonly<Record<string, FactInputSpec>>, Readonly<Record<string, FieldPath>>, string> & Readonly<{
    scope?: 'record'
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    answer(view: ObjectView, record: SuiteRecord<K>, inputs: any): FactAnswerResult<Readonly<Record<string, FieldPath>>, string>
  }>) |
  (FactBase<Readonly<Record<string, FactInputSpec>>, Readonly<Record<string, FieldPath>>, string> & Readonly<{
    scope: 'collection'
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    answer(view: ObjectView, inputs: any): FactAnswerResult<Readonly<Record<string, FieldPath>>, string>
  }>)

export type ObjectFacts = { readonly [K in ObjectName]?: readonly AnyObjectFact<K>[] }

/** Derive compile-time `FactShapes` for `ObjectClient` from a typed `ObjectFacts` map. */
export type FactShapesOf<T extends ObjectFacts> = {
  readonly [K in keyof T as T[K] extends readonly (infer _F)[] ? K : never]:
    T[K] extends readonly (infer F)[] ? {
      readonly [E in F as E extends { readonly name: infer Name extends string } ? Name : never]:
        E extends { readonly scope: 'collection'; readonly inputs: infer I extends Readonly<Record<string, FactInputSpec>> }
          ? { readonly scope: 'collection'; readonly inputs: FactInputValues<I> }
          : E extends { readonly inputs: infer I extends Readonly<Record<string, FactInputSpec>> }
            ? { readonly scope: 'record'; readonly inputs: FactInputValues<I> }
            : never
    } : never
}
