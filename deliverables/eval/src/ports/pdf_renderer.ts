/**
 * @module
 * Defines the driven port interface for rendering legal document specifications to PDF files.
 */

import type { LegalDocumentSpec } from "../domain/index.js";

/**
 * Driven Port: renders a pure LegalDocumentSpec into a PDF at the target location
 * and returns the number of pages written.
 *
 * Swap implementations freely (PdfkitPdfRenderer, PlaywrightPdfRenderer, ScannedPdfRenderer, InMemoryPdfRenderer).
 */
export interface PdfRenderer {
  render(spec: LegalDocumentSpec, outputPath: string): Promise<number>;
}
