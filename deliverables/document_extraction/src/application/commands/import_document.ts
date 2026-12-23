/**
 * Import a reviewed document: keep the file and its text, file it in the Library, and save the records read from
 * it with a link to the file and to the passage behind each value.
 *
 * Rules:
 * - The proposal must belong to the stored text, and the text to the bytes: one revision, the SHA-256 of the file.
 * - Every check runs before anything is written. The file is kept just before the records are saved, and a
 *   file this import added is removed again if the save is refused, so a refusal leaves the workspace as it was.
 *   Its revision names its bytes, so keeping a file that is already kept changes nothing. (AGENTS.md)
 * - These checks run on this device and protect nothing against someone who controls it.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { extractionError } from '#domain/extraction_errors'
import type { Proposal } from '#domain/engine/proposal'
import type { Decisions } from '#domain/engine/save_plan'
import type { Library } from '#domain/contracts/library'
import type { ExtractionRegistry } from '#application/extraction_registry'
import type { InstalledBlueprints } from '#application/ports/outbound/installed_blueprints'
import type { RecordBatch } from '#application/ports/outbound/record_batch'
import type { DocumentFiles, StoredDocument } from '#application/ports/outbound/document_files'
import { revisionOf, sha256 } from '#domain/text/source_file'
import { commitSave, prepareSave, type SavedRecord } from '#application/commands/save_proposal'

export async function importDocument(registry: ExtractionRegistry, installed: InstalledBlueprints, batch: RecordBatch,
    files: DocumentFiles, request: Readonly<{
      requestId: string; proposal: Proposal; decisions: Decisions; document: StoredDocument; library: Library
    }>): Promise<Result<readonly SavedRecord[]>> {
  const { document, proposal } = request
  const fingerprint = await sha256(document.bytes)
  if (document.file.fingerprint !== fingerprint || document.file.revision !== revisionOf(fingerprint) ||
      document.file.byteSize !== document.bytes.byteLength ||
      document.text.revision !== document.file.revision || proposal.revision !== document.file.revision) {
    return { ok: false, error: extractionError('invalid_source', 'revision') }
  }
  const plan = prepareSave(registry, installed, {
    requestId: request.requestId, proposal, decisions: request.decisions,
    source: { file: document.file, library: request.library },
  })
  if (!plan.ok) return plan
  if (batch.atomicFile) {
    return commitSave(batch, request.requestId, plan.value, document)
  }
  const kept = await files.keep(document)
  if (!kept) return { ok: false, error: extractionError('file_unavailable', document.file.name) }
  const saved = await commitSave(batch, request.requestId, plan.value)
  if (!saved.ok && kept === 'added') {
    try { await files.forget(document.file.revision) } catch { /* preserve the original save refusal */ }
  }
  return saved
}

