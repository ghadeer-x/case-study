/**
 * What one business context contributes to extraction: the blueprint it fills, the documents it reads,
 * its wording and its rules. A context fills only its own blueprint.
 *
 * Rules:
 * - Name the blueprint by permanent ID. Never infer a durable ID from the current name. (suite_implementation_plan.md)
 * - Every target must resolve in the active blueprint whenever the context is used.
 *
 * Not here:
 * - Business rules about the records themselves. The Suite blueprint and its Actions own them.
 * @module
 */
import type { DocumentKind } from '#domain/contracts/document_kind'
import type { Extractor } from '#domain/contracts/extractor'
import type { Lexicon } from '#domain/contracts/lexicon'
import type { Resolver } from '#domain/contracts/resolver'
import type { Language } from '#domain/text/document_text'
import type { Trail } from '#domain/contracts/trail'
import type { Citations } from '#domain/contracts/citations'
import type { RefersTo } from '#domain/contracts/known_record'
import type { PartyRegister } from '#domain/contracts/party_register'

/** How a document becomes a proposal. Nothing here knows how a record is saved. */
export type ContextReading = Readonly<{
  documents: readonly DocumentKind[]
  lexicon: Readonly<Partial<Record<Language, Lexicon>>>
  extractors: readonly Extractor[]
  resolvers: readonly Resolver[]
  /** Every reason a rule may give for asking a person, in both languages. */
  reasons?: Readonly<Record<string, Readonly<Record<'en' | 'ar', string>>>>
  /** The saved record a document may refer to, read again beside it once a person names it. */
  refersTo?: RefersTo
}>

/** What saving adds to a reviewed proposal. Nothing here reads the text. */
export type ContextSaving = Readonly<{
  /**
   * Properties that record which document revision a record was read from, such as
   * `property:facilities.agreement.document_revision`. Filled from the proposal.
   */
  sourceRevision?: readonly string[]
  /**
   * The Module relationship that links each object's records to the imported file, by object, such as
   * `object:facilities.agreement` → `agreement_source`. Filled with the file.
   */
  sourceLink?: Readonly<Record<string, string>>
  /**
   * The relationships that hold a party the document names, such as a borrower, and the register where a party
   * no existing record matches is created. Without it a person must choose an existing record for every party.
   */
  parties?: Readonly<{ register: PartyRegister; relationships: readonly string[] }>
  /** Records saved beside the proposal, such as evidence for each value and items still open. */
  trail?: Trail
  /** Reads that evidence back, so a person can see each value beside the passage it came from. */
  citations?: Citations
}>

export type ExtractionContext = Readonly<{
  key: string
  /** The permanent ID, and the name that qualifies every target. */ blueprint: Readonly<{ id: string; name: string }>
  reading: ContextReading
  saving: ContextSaving
}>

export const defineContext = (context: ExtractionContext) => context
