/**
 * @module
 * Defines pure data structures for synthetic legal documents, facility bundles, and folder name formatting.
 */

import type { DocumentMeta, EvalCase } from "./model.js";

export interface TableBlock {
  headers: string[];
  rows: string[][];
}

export interface DocumentSection {
  heading: string;
  paragraphs?: string[];
  table?: TableBlock;
}

export interface LegalDocumentSpec {
  kicker: string;
  title: string;
  metaLine: string;
  headerLabel: string;
  sections: DocumentSection[];
  borrower: string;
  lender: string;
}

export interface GeneratedDocumentContent {
  meta: DocumentMeta;
  spec: LegalDocumentSpec;
}

export interface GeneratedFacilityBundle {
  evalCase: EvalCase;
  documents: GeneratedDocumentContent[];
}

export type GeneratorProfile = "clean" | "amended" | "adversarial" | "mixed";

export function slugifyCaseName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 28);
}
