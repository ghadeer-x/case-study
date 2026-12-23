/**
 * Propose records for a document whose type a person has confirmed. Nothing is saved.
 *
 * Rules:
 * - Bind contexts against the installed Suite at the moment of the request, so a changed grant or activation
 *   applies at once. A context that reads this type but is unavailable is reported, not hidden. (AGENTS.md)
 * - The person confirms the document type. Recognition scores only suggest it. (contracts/document_kind.ts)
 * - When a person names the record the document refers to, propose again with that record beside the document.
 * @module
 */
import { splitClauses } from '#domain/clauses/clause_tree'
import type { ReadBeside } from '#domain/contracts/known_record'
import type { Proposal } from '#domain/engine/proposal'
import { runExtraction } from '#domain/engine/run_extraction'
import type { DocumentText } from '#domain/text/document_text'
import type { ExtractionRegistry } from '#application/extraction_registry'
import type { InstalledBlueprints } from '#application/ports/outbound/installed_blueprints'

export function proposeTerms(registry: ExtractionRegistry, installed: InstalledBlueprints,
    document: DocumentText, documentKind: string, beside?: ReadBeside): Proposal {
  const reads = (kinds: readonly { key: string }[]) => kinds.some(kind => kind.key === documentKind)
  const availability = registry.availability(installed)
  return runExtraction({
    document, documentKind, beside, clauses: splitClauses(document),
    contexts: availability.flatMap(row => row.ok ? [row.bound] : []),
    unavailable: availability.flatMap(row => !row.ok && reads(registry.context(row.key)?.reading.documents ?? [])
      ? [{ context: row.key, error: row.error }] : []),
  })
}

/** Which document types the usable contexts recognize, best first, for the person to confirm. */
export function suggestDocumentKinds(registry: ExtractionRegistry, installed: InstalledBlueprints, document: DocumentText) {
  return registry.usable(installed)
    .flatMap(({ context }) => context.reading.documents.map(kind => ({ context: context.key, kind: kind.key, score: kind.recognize(document) })))
    .filter(row => row.score > 0)
    .sort((a, b) => b.score - a.score || a.kind.localeCompare(b.kind))
}
