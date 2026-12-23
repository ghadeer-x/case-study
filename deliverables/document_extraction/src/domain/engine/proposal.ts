/**
 * What extraction hands to a person: the records it would create, the values it is sure of, and every term that
 * needs a decision. Nothing here is saved.
 *
 * Rules:
 * - A value under review is withheld from its record. The review carries what was found, so the record stays
 *   unset until a person decides.
 * - A record says it lacks a required term, and an agreement that it has no covenants, as a review. (requirements.ts)
 * - Every value, link and review names the rules that produced it and the passages that support it.
 * @module
 */
import type { AppError } from '@a27/core/primitives'
import type { Candidate, Gap, RecordKey } from '#domain/contracts/candidate'
import type { Span } from '#domain/text/span'

export type Provenance = Readonly<{ context: string; rule: string; stage: 'extractor' | 'resolver' | 'blueprint' }>
export type Stamped = Readonly<{ candidate: Candidate; provenance: Provenance; clause?: string }>

export type Finding = Readonly<{
  value?: string | readonly string[]; to?: RecordKey; evidence: readonly Span[]; confidence: number
  /** No passage states the value. It was worked out from the ones cited. */ derived?: true
  provenance: readonly Provenance[]
}>

export type SettledValue = Readonly<{ target: string; value: string | readonly string[] } & Omit<Finding, 'value' | 'to'>>
export type SettledLink = Readonly<{ target: string; to: RecordKey } & Omit<Finding, 'value' | 'to'>>

export type ReviewNeed = Readonly<{
  /** A target that is an object, such as `object:facilities.covenant`, asks for a record the blueprint expects. */
  record: RecordKey; target: string; gap: Gap
  /** The blueprint refuses the record without a value here, so the term cannot stay empty. */ required: boolean
  /** What the rules found, when they found anything. */ findings: readonly Finding[]
  /** Why a person must decide, from the context's `reasons`. */ reasons: readonly string[]
  /** Passages a rule cited for the gap itself, such as a reference to a missing schedule. */ evidence: readonly Span[]
  provenance: readonly Provenance[]
}>

export type ProposedRecord = Readonly<{
  context: string; record: RecordKey; values: readonly SettledValue[]; links: readonly SettledLink[]
}>

export type Rejection = Readonly<{ provenance: Provenance; error: AppError; clause?: string; target?: string }>

export type Proposal = Readonly<{
  revision: string
  documentKind: string
  /** The saved record the document was read beside, once a person named one. */ beside?: string
  records: readonly ProposedRecord[]
  reviews: readonly ReviewNeed[]
  /** Output a rule was not allowed to give. Kept so a broken rule is visible, never silently dropped. */
  rejected: readonly Rejection[]
  /** Candidates a resolver removed, with the resolver that removed them. */
  withdrawn: readonly Readonly<{ provenance: Provenance; by: Provenance; target: string }>[]
  /** Contexts that read this document type but could not run, with the reason. */
  skipped: readonly Readonly<{ context: string; error: AppError }>[]
}>
