/**
 * Read a file a person chose: its revision, its text page by page, and where that text sits on each page.
 *
 * Rules:
 * - A page with a text layer is read from it. A page without one is read by OCR, and keeps that origin.
 * - An unreadable or unsupported file returns an explicit refusal.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import type { StoredDocument } from '#application/ports/outbound/document_files'

export type ReadProgress = Readonly<{ page: number; pages: number; ocr: boolean }>

export type ChosenFile = Readonly<{ name: string; type: string; bytes: Uint8Array }>

export interface DocumentReader {
  read(file: ChosenFile, progress?: (progress: ReadProgress) => void): Promise<Result<StoredDocument>>
}
