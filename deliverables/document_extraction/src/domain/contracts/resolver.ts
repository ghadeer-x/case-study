/**
 * A rule that runs after every extractor of its context, over all their candidates: scoping terms to a facility,
 * linking an amendment to the limit it overrides, or turning disagreement into a gap.
 *
 * Rules:
 * - It returns only what changes. Every candidate it does not mention stays as it is.
 * - It may add or withdraw candidates. It never invents a quote. (doc/document_extraction_plan.md)
 * - A withdrawn candidate is one it was given. The engine records the withdrawal.
 * @module
 */
import type { Candidate } from '#domain/contracts/candidate'
import type { KnownRecord } from '#domain/contracts/known_record'
import type { DocumentText } from '#domain/text/document_text'

export type Resolution = Readonly<{ add?: readonly Candidate[]; withdraw?: readonly Candidate[] }>

export type Resolver = Readonly<{
  key: string
  version: number
  targets: readonly string[]
  /** `known` is the saved record the document refers to, with its related records. Empty until a person names it. */
  run(candidates: readonly Candidate[], known: readonly KnownRecord[],
    source: Readonly<{ document: DocumentText; documentKind: string }>): Resolution
}>

export const defineResolver = (resolver: Resolver) => resolver
