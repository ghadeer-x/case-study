/**
 * The wording a context understands: each group maps canonical values to the phrases that express them.
 *
 * Rules:
 * - A candidate phrase, such as "Debt to EBITDA" for leverage, is only a lead. A value read from it goes to review
 *   unless the document's own definition confirms it. (doc/document_extraction_plan.md)
 * @module
 */
export type LexiconEntry = Readonly<{ terms: readonly string[]; candidates?: readonly string[] }>

/** group → canonical value → wording. For example comparison → lte → ["shall not exceed", …]. */
export type Lexicon = Readonly<Record<string, Readonly<Record<string, LexiconEntry>>>>
