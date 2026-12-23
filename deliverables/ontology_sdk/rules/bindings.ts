/**
 * How an area binds its code to a Suite object: the generated object, the rules that guard it, and one command per Action.
 *
 * Rules:
 * - Code binds by importing the generated object from `@a27/ontology-sdk/suite`. It never writes an object or Action name.
 * - Each rule is a named unit in its own home: the record's class, its aggregate root, or the whole collection.
 * - A command carries out one generated Action. It is the Action family of the shared Command (`@a27/core/command`): built
 *   once with its receiver, which holds the business work. The engine is its invoker.
 * - A new Suite Action fails to compile until its object's binding has a command for it.
 * @module
 */
import type { Command } from '@a27/core/command'
import type { ActionField, Result, Value } from '#contracts/ontology_reader'
import type { ObjectRecord } from '#contracts/objects'
import type { SuiteObjects } from '#generated/suite_objects'
import type { ActionPolicy, PolicyText } from '#rules/action_policy'
import type { ActionOutcome, AssignedRule, LinkedChange, LinkedRecord, ObjectName, ObjectView, Proposed, RuleScope } from '#rules/object_rules'

type ActionName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['actions'], string>
type FieldName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['properties'], string>

/** One Action as the generator writes it from the Suite. */
export type GeneratedAction<K extends ObjectName, A extends string = string> = Readonly<{
  object: K; action: A; from: readonly string[]; to: readonly string[]
  writes: readonly string[]; derives: readonly string[]
  /** The Actions this one only follows. Nobody can ask for such an Action. */ follows: readonly string[]
}>

/** One object as the generator writes it from the Suite. */
export type GeneratedObject<K extends ObjectName> = Readonly<{
  object: K
  /** The root of the aggregate this object joins, when it joins one. */ aggregate?: ObjectName
  states: readonly string[]
  actions: { readonly [A in ActionName<K>]: GeneratedAction<K, A> }
}>

/**
 * One named rule. A broken rule refuses with its key and words.
 * `undefined` means a fact it compares is hidden, so it refuses without naming itself.
 */
export type Rule<I> = Readonly<{
  key: string
  /** What a person reads when the rule refuses. `null` for a rule only code could break. */ words: PolicyText | null
  holds(input: I): boolean | undefined
}>

/** The change an Action proposes: the record as it would be, the state it would reach, and the caller's view. */
export type Change<K extends ObjectName> = Readonly<{ proposed: Proposed<K>; state: string; scope: RuleScope<K> }>

/**
 * The root of the aggregate a record joins, read whole from the caller's view with the proposed record in place.
 * Its rules hold across the root and every member in one change.
 */
export type AggregateRoot<K extends ObjectName, R> = Readonly<{
  /** Nothing when a member is hidden or incomplete. The change is then refused without words. */
  load(change: Change<K>): R | undefined
  rules: readonly Rule<R>[]
}>

/** What the engine asks before it offers an Action and again before it runs one: the stored record and the state it would reach. */
export type ActionQuery<K extends ObjectName> = Readonly<{ scope: RuleScope<K>; state: string }>

/** One request to carry out an Action. `pending` holds what a batch of creations still has to complete. */
export type ActionRequest<K extends ObjectName> = Change<K> & Readonly<{ pending?: Set<string> }>

/**
 * The command for one Action. Whether the Action is offered and whether it runs come from the same receiver, so
 * discovery and execution agree. `canExecute` says why not, in words a person can act on.
 * `execute` returns the derived values, receipt evidence and any linked record change, with the proposal in place.
 */
export interface ActionCommand<K extends ObjectName, A extends ActionName<K> = ActionName<K>>
  extends Command<ActionRequest<K>, Result<ActionOutcome<K>>, Result<void>, ActionQuery<K>> {
  readonly action: GeneratedAction<K, A>
  /** The versioned business policy governing this Action, when it has one. */ readonly policy?: ActionPolicy
  /** True when the Action computes fields its Suite declares in `derives`. The engine runs it to fill them in. */
  readonly derives?: true
  /** Whether the caller's grants cover the facts this Action depends on. Checked on discovery, execution and retry. */
  authorized?(view: ObjectView): boolean
}

/**
 * Everything an area governs about one object. `C` is the record's class, `R` the root of its aggregate.
 * The engine checks the record against its Suite, then runs the record's rules, the aggregate's rules and the
 * collection's rules in that order, then the command. It writes everything in one change or nothing.
 */
export type ObjectBinding<K extends ObjectName, C = never, R = never> = Readonly<{
  object: GeneratedObject<K>
  /** The proposed record as its class. Nothing when it cannot be read: the change is then refused without words. */
  read?(proposed: Proposed<K>, state: string): C | undefined
  /** Rules of the record alone, in the order a person would check them. */ rules?: readonly Rule<C>[]
  aggregate?: AggregateRoot<K, R>
  /** Rules that compare the record with every other of its kind, such as one share per lender. */
  across?: readonly Rule<Change<K>>[]
  /** The field that records who acted. The engine fills it in, and nobody can type it. */ attests?: FieldName<K>
  /** Links another Module declares that this object's calculations follow. */
  borrows?: readonly Readonly<{ module: string; object: ObjectName; link: string }>[]
  /** One command for every Action a person can ask for. */
  commands: { readonly [A in ActionName<K>]: ActionCommand<K, A> }
}>

/** Any one object's binding, for the plain list an area exports. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyBinding = { [K in ObjectName]: ObjectBinding<K, any, any> }[ObjectName]

/**
 * Erased runtime view of `ObjectBinding` / `RuleScope` / `ActionCommand` owned directly beside
 * their compile-time definitions so host execution cannot silently drift from SDK contracts.
 */
export type RuntimeProposed = Pick<ObjectRecord, 'id' | 'values' | 'links'>
export type RuntimeRuleScope = Readonly<{
  view: ObjectView
  action: string
  current?: ObjectRecord
  actor: string
  human: boolean
  rulesEnabled?: boolean
  canReadRules?: boolean
  assignedRule?(subjectId: string, on: string): AssignedRule | undefined
  others(): readonly ObjectRecord[]
  check(change: LinkedChange): Result<void>
  unique(proposed: RuntimeProposed, fields: readonly string[]): boolean | undefined
  acyclic(proposed: RuntimeProposed, link: string): boolean | undefined
}>
export type RuntimeCommandOutcome = Readonly<{
  values?: Record<string, Value>
  evidence?: Readonly<Record<string, unknown>>
  effect?: LinkedChange | LinkedRecord
}>
export type RuntimeChange = Readonly<{ proposed: RuntimeProposed; state: string; scope: RuntimeRuleScope }>
export type RuntimeRule = Readonly<{
  key: string
  words: PolicyText | null
  holds(input: unknown): boolean | undefined
}>
export type RuntimeCommand = Readonly<{
  action: Readonly<{ action: string }>
  policy?: ActionPolicy
  derives?: true
  authorized?(view: ObjectView): boolean
  canExecute?(query: Readonly<{ scope: RuntimeRuleScope; state: string }>): Result<void>
  execute(request: RuntimeChange & Readonly<{ pending?: Set<string> }>): Result<RuntimeCommandOutcome>
}>
export type RuntimeBinding = Readonly<{
  object: Readonly<{ object: string }>
  read?(proposed: RuntimeProposed, state: string): unknown
  rules?: readonly RuntimeRule[]
  aggregate?: Readonly<{ load(change: RuntimeChange): unknown; rules: readonly RuntimeRule[] }>
  across?: readonly RuntimeRule[]
  attests?: string
  borrows?: readonly Readonly<{ module: string; object: string; link: string }>[]
  commands: Readonly<Record<string, RuntimeCommand>>
}>
export type RuntimeAffordance = Readonly<{
  offers?: Readonly<Record<string, (target: ObjectRecord, current?: ObjectRecord) => boolean>>
  form?(scope: RuntimeRuleScope, fields: ActionField[], discovering: boolean): ActionField[] | undefined
}>

/** Project a compile-time `AnyBinding` onto its canonical erased `RuntimeBinding` view for engine dispatch. */
export function asRuntimeBinding(binding: AnyBinding): RuntimeBinding {
  return binding as unknown as RuntimeBinding
}
