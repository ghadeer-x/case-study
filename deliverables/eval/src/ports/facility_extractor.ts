/**
 * @module
 * Defines the driven port for the extractor under evaluation.
 *
 * Rules:
 * - An extractor receives the documents and the dates to answer for. It never receives the answer key.
 */

import type { CaseAnswers } from "../domain/index.js";

export interface SourceDocument {
  filename: string;
  bytes: Uint8Array;
}

export interface ExtractionQuestion {
  documents: readonly SourceDocument[];
  /** Days on which the covenant limit in force is wanted. */
  days: readonly string[];
}

export interface FacilityExtractor {
  extract(question: ExtractionQuestion): Promise<CaseAnswers>;
}
