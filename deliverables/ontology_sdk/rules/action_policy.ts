/**
 * A business policy: what must be true before one Action may run. The owning area writes it in code.
 * A Suite describes the Action itself: its states, fields, permissions and labels.
 * Rules:
 * The owning area applies its policy to every call. A Suite can neither name a policy nor switch one off.
 * Activation refuses a release whose Actions no longer match what a policy was written for.
 * Raise the version whenever a decision could change. Each accepted Action keeps the version that allowed it.
 * @module
 */
import type { GeneratedAction } from '#rules/bindings'
import type { ObjectName } from '#rules/object_rules'

export type PolicyText = Readonly<{ en: string; ar: string }>

export type PolicyRequirement = Readonly<{
  key: string
  label: PolicyText
  /** Why the requirement exists. Omit it when the label already says so. */ rationale?: PolicyText
  /** The generated Action that establishes it, such as `suite.facilities.review_item.actions.resolve_review`. */
  after?: GeneratedAction<ObjectName>
}>

export type ActionPolicy = Readonly<{
  key: string
  version: number
  /**
   * The generated Action the policy was written for: its object, its transition and the fields it derives. No other
   * Action may reach a state it leads to.
   */
  action: GeneratedAction<ObjectName>
  requires: readonly PolicyRequirement[]
  /** The calculation that produces the Action's `derives`. Nobody can type these fields. */ calculates?: PolicyText
  /** Every fact the decision depends on, by object. */ reads: Readonly<Record<string, readonly string[]>>
}>

/** The policy version recorded with an accepted Action. */
export type AppliedPolicy = Readonly<{ key: string; version: number }>

/** A dated report a screen may show in place of a plain table. The owning area calculates its rows. */
export type ReportContract = Readonly<{ key: string; module: string; object: string; columns: Readonly<Record<string, string>> }>
