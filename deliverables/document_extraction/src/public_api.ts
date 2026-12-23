/**
 * Read a document and propose records for a Suite blueprint, each value with the passage that supports it.
 *
 * Rules:
 * - The package knows no business. A host registers each business context, such as Private Credit's
 *   Facilities rules, through `defineContext`, and binds the ports to its Suite and storage.
 * - Storage, browser APIs and application commands stay in the host.
 * @module
 */
export { type BoundContext, type InstalledBlueprint } from '#domain/contracts/bind_context'
export { type Citation, type Citations } from '#domain/contracts/citations'
export { type Candidate, type Gap, type RecordKey } from '#domain/contracts/candidate'
export { type Clause } from '#domain/contracts/clause'
export { splitClauses } from '#domain/clauses/clause_tree'
export { type DocumentKind } from '#domain/contracts/document_kind'
export { defineContext, type ExtractionContext } from '#domain/contracts/extraction_context'
export { defineExtractor, type Extractor, type ExtractorInput } from '#domain/contracts/extractor'
export { type KnownRecord, type ReadBeside, type RefersTo } from '#domain/contracts/known_record'
export { type Lexicon, type LexiconEntry } from '#domain/contracts/lexicon'
export { defineLibrary, type ExcerptInput, type Library, type LibraryExcerpt } from '#domain/contracts/library'
export { defineRegister, type PartyRegister } from '#domain/contracts/party_register'
export { defineResolver, type Resolver } from '#domain/contracts/resolver'
export { type Trail, type TrailRecord, type TrailTarget } from '#domain/contracts/trail'
export { oursIn } from '#domain/engine/perspective'
export { type Finding, type Proposal, type ProposedRecord, type Provenance, type ReviewNeed, type SettledLink, type SettledValue } from '#domain/engine/proposal'
export { REVIEW_BELOW } from '#domain/engine/review_policy'
export { creatingAction, decisionKey, type Decisions, type Reference, type StepValue } from '#domain/engine/save_plan'
export { assemblePage, languageOf, placeRun, type TextRun } from '#domain/text/assemble_page'
export { ocrScale, readOcrWords, type OcrBlock, type OcrRegion } from '#adapters/ocr'
export {
  assessPageText, detectLanguage, MIN_NATIVE_CHARS, normalizeArabicPdf, stripBoilerplate,
  type PageAssessment, type PageQualityReason, type PageQualityStatus,
} from '#domain/text/page_quality'
export {
  triageDocument, type CompoundSignal, type DocumentTriage, type IntakeStatus, type NonContractSignal,
} from '#domain/text/document_triage'
export { type DocumentText, type Language, type OcrReading, type PageText, type TextOrigin } from '#domain/text/document_text'
export {
  buildDigitalPage, segmentDigitalText,
  type DigitalBlock, type DigitalBlockKind, type DigitalPage, type DigitalPageSection, type DigitalTextRun,
} from '#domain/text/digital_page'
export { type Highlight, highlightOf, type PageLayout, type TextBox } from '#domain/text/page_layout'
export { matchParty, nameWords, partyKey, type PartyMatch, sameParty } from '#domain/text/party_names'
export { revisionOf, sha256, type SourceFile, titleFromName } from '#domain/text/source_file'
export { type Span, spanOf, verifySpan } from '#domain/text/span'
export { extractionError } from '#domain/extraction_errors'
export { matchTerms, type TermMatch } from '#domain/lexicon/lexical_matcher'
export { parseDate } from '#domain/parsers/calendar_date'
export { parseClauseRef } from '#domain/parsers/clause_ref'
export { parseMoney } from '#domain/parsers/money'
export { asciiDigits, plainDecimal, wordAmount } from '#domain/parsers/numbers'
export { findPartyDefinitions } from '#domain/parsers/party_definition'
export { parseRate } from '#domain/parsers/rate_bps'
export { parseRatio } from '#domain/parsers/ratio'
export { importDocument } from '#application/commands/import_document'
export { proposeTerms, suggestDocumentKinds } from '#application/commands/propose_terms'
export { type SavedRecord, saveProposal } from '#application/commands/save_proposal'
export { type Availability, ExtractionRegistry, registerContexts } from '#application/extraction_registry'
export { type DocumentFiles, type StoredDocument } from '#application/ports/outbound/document_files'
export { type ChosenFile, type DocumentReader, type ReadProgress } from '#application/ports/outbound/document_reader'
export { type InstalledBlueprints } from '#application/ports/outbound/installed_blueprints'
export { type RecordBatch } from '#application/ports/outbound/record_batch'
