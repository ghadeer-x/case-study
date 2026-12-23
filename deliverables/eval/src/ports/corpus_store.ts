/**
 * @module
 * Defines the driven port interface for writing and reading evaluation case bundles and manifests.
 */

import type { EvalCase } from "../domain/model.js";
import type { GeneratedFacilityBundle } from "../domain/index.js";
import type { SourceDocument } from "./facility_extractor.js";

export interface SavedCaseSummary {
  caseId: string;
  folderName: string;
  documentCount: number;
  tags: string[];
}

export interface StoredCase {
  evalCase: EvalCase;
  documents: SourceDocument[];
}

/**
 * Driven Port: persists and reads evaluation corpora (PDFs, expected.json, metadata, manifest).
 *
 * Swap implementations freely (FsCorpusStore, S3CorpusStore, InMemoryCorpusStore).
 */
export interface CorpusStore {
  writeCaseBundle(
    corpusDir: string,
    folderName: string,
    bundle: GeneratedFacilityBundle,
  ): Promise<SavedCaseSummary>;
  writeManifest(corpusDir: string): Promise<string>;
  readCases(corpusDir: string): Promise<StoredCase[]>;
}
