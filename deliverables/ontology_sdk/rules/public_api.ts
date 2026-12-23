/**
 * How an area governs and presents its own objects in code: domain rules, policies, facts and UI affordances. Screen layout is
 * not ontology: the host owns it.
 *
 * Rules:
 * - Types only. The engine that runs a rule belongs to the host.
 * @module
 */
/** A rule answers with a result, and refuses with reasons. */
export type { Reason, Refused, Result } from '#contracts/ontology_reader'
export type * from '#rules/object_rules'
export { asRuntimeBinding } from '#rules/bindings'
export type * from '#rules/bindings'
export type * from '#rules/object_presentation'
export type * from '#rules/action_policy'
