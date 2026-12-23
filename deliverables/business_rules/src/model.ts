/**
 * The typed inputs, published rules and ordered decisions shared by all callers.
 * A source is the stable field or group path supplied by the host. The owning
 * Suite increments its fact version if the meaning changes without a type change.
 * @module
 */
import type { CurrencyCode, valueTypes } from '@a27/ontology-sdk/values'

type FactIdentity = Readonly<{ id: string; source: string; version: number }>
export type FactDefinition = FactIdentity & (
  | Readonly<{ type: keyof typeof valueTypes & 'money'; currency: CurrencyCode }>
  | Readonly<{ type: 'integer'; unit: string }>
  | Readonly<{ type: 'choice'; choices: readonly string[] }>
)
export type RuleContract = Readonly<{ action: string; facts: readonly FactDefinition[] }>

export type Operand = number | Readonly<{ amount: string; currency: CurrencyCode }>
export type Rule = Readonly<{
  id: string
  key: string
  /** Unique positive position in this version. */
  position: number
  fact: string
  operator: 'minimum' | 'maximum'
  value: Operand
  /** A choice key, independent of its display label. */
  when?: Readonly<{ fact: string; is: string }>
}>

export type RuleDraft = Readonly<{
  id: string
  version: number
  mode: 'none' | 'rules'
  rules: readonly Rule[]
}>

/** Increment when the same inputs could produce a different decision. */
export const RULE_SEMANTICS = 1

export type RuleVersion = RuleDraft & Readonly<{
  contract: RuleContract
  semantics: number
  /** The ordered rule identities expected when reloading this publication. */
  ruleIds: readonly string[]
}>

export type RuleResult = Readonly<{
  ruleId: string
  key: string
  status: 'passed' | 'failed' | 'indeterminate' | 'not_applicable'
  actual?: Operand
  expected?: Operand
}>

export type Decision = Readonly<{
  status: 'passed' | 'failed' | 'indeterminate'
  /** The first blocking rule, absent when the whole version is unreadable or the decision passes. */
  ruleId?: string
  results: readonly RuleResult[]
  semantics: number
  id: string
  version: number
}>
