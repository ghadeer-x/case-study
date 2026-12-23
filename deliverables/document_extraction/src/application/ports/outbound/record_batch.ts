/**
 * Save new records through the installed Suite's own Actions, all or nothing.
 *
 * Not here:
 * - The host submits each step through the same permission, transition and value checks as a single Action.
 * @module
 */
import type { SaveStep } from '#domain/engine/save_plan'
import type { StoredDocument } from '#application/ports/outbound/document_files'

/** One step's record, and the record the host's rules opened beside it, such as a review of a contradiction. */
export type BatchRecord = Readonly<{ id: string; opened?: Readonly<{ object: string; id: string }> }>

export type BatchRefusal = Readonly<{ error: string; step?: string }>

export interface RecordBatch {
  /** When true, `save(requestId, steps, document)` persists `document` atomically inside the same transaction as the Suite records. */
  readonly atomicFile?: boolean
  /** The same request ID replays the recorded result instead of saving twice. Returns records by step ref. */
  save(requestId: string, steps: readonly SaveStep[], document?: StoredDocument):
    Promise<{ ok: true; value: Readonly<Record<string, BatchRecord>> } | { ok: false; error: BatchRefusal }>
}
