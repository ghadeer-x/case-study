/**
 * Where an imported file is kept with the text read from it, by revision.
 *
 * Rules:
 * - A revision names the exact bytes. Keeping the same revision twice keeps one copy and changes nothing.
 * - The text and layout belong to the revision that produced them, so a citation always shows the passage it
 *   quotes. (domain/text/document_text.ts)
 * @module
 */
import type { DocumentText } from '#domain/text/document_text'
import type { PageLayout } from '#domain/text/page_layout'
import type { SourceFile } from '#domain/text/source_file'

export type StoredDocument = Readonly<{
  file: SourceFile; bytes: Uint8Array; text: DocumentText; layout: readonly PageLayout[]
}>

export interface DocumentFiles {
  /** `added` when this call stored it, `kept` when it was already stored, false when it could not be stored. */
  keep(document: StoredDocument): Promise<'added' | 'kept' | false>
  /** Remove a file this client added, after the save it belonged to was refused. */
  forget(revision: string): Promise<void>
  read(revision: string): Promise<StoredDocument | undefined>
}
