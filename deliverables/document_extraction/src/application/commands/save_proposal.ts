/**
 * Save a reviewed proposal as new records, through the installed blueprint's Actions, all or nothing.
 *
 * Rules:
 * - Bind each context again at the moment of saving. A revoked grant or an incompatible target refuses the save.
 * - Every reference and review needs a person's decision before anything is written. (domain/engine/save_plan.ts)
 * - The batch includes the Library file and any new parties. Both mappings must resolve to their installed
 *   objects, actions and fields. The file revision must match the proposal.
 * - A refusal names the record that failed and writes nothing.
 * - These checks run on this device and protect nothing against someone who controls it.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { extractionError } from '#domain/extraction_errors'
import type { RecordKey } from '#domain/contracts/candidate'
import type { Proposal } from '#domain/engine/proposal'
import { planSave, type Decisions, type SavePlan } from '#domain/engine/save_plan'
import type { Trail } from '#domain/contracts/trail'
import type { Library } from '#domain/contracts/library'
import type { PartyRegister } from '#domain/contracts/party_register'
import type { SourceFile } from '#domain/text/source_file'
import type { ExtractionRegistry } from '#application/extraction_registry'
import type { InstalledBlueprints } from '#application/ports/outbound/installed_blueprints'
import type { RecordBatch } from '#application/ports/outbound/record_batch'
import type { StoredDocument } from '#application/ports/outbound/document_files'

export type SavedRecord = Readonly<{
  record: RecordKey; id: string
  /** The record whose saving opened this one. The document does not state it, so no passage stands behind it. */ openedBy?: RecordKey
}>

/** The file the proposal was read from, and the Library that keeps it. */
export type ImportedSource = Readonly<{ file: SourceFile; library: Library }>

export type SaveRequest = Readonly<{ requestId: string; proposal: Proposal; decisions: Decisions; source?: ImportedSource }>

/** Revision references and party names both travel as strings. Check their meaning before saving. */
function destination(installed: InstalledBlueprints, mapping: Library | PartyRegister, fields: readonly string[]) {
  const blueprint = installed.blueprint(mapping.blueprint.id)
  if (!blueprint) return
  const { ids, propertyTypes } = blueprint
  const objectId = ids[mapping.object], actionId = ids[mapping.action]
  const prefix = mapping.object.replace(/^object:/, 'property:') + '.'
  if ('revision' in mapping ? propertyTypes[ids[prefix + mapping.revision]] !== 'revision_ref'
    : propertyTypes[ids[prefix + mapping.name]] !== 'text') return
  if (objectId && actionId && fields.every(name => ids[prefix + name])) return { objectId, actionId }
}

export async function saveProposal(registry: ExtractionRegistry, installed: InstalledBlueprints, batch: RecordBatch,
    request: SaveRequest): Promise<Result<readonly SavedRecord[]>> {
  const plan = prepareSave(registry, installed, request)
  return plan.ok ? commitSave(batch, request.requestId, plan.value) : plan
}

/** Every check that needs no write: availability, decisions, the source and the plan. */
export function prepareSave(registry: ExtractionRegistry, installed: InstalledBlueprints, request: SaveRequest): Result<SavePlan> {
  const { proposal, decisions } = request
  if (!proposal.records.length) return { ok: false, error: extractionError('unknown_record', 'proposal') }
  const availability = registry.availability(installed)
  const ids = new Map<string, string>()
  const sourceRevision: string[] = [], comparedWith: string[] = []
  const trails = new Map<string, { blueprint: string; trail: Trail }>()
  const links = new Map<string, string>()
  const evidenceObjects = new Set<string>()
  const relationships = new Set<string>()
  let register: PartyRegister | undefined
  for (const key of new Set(proposal.records.map(row => row.context))) {
    const row = availability.find(item => item.key === key)
    if (!row) return { ok: false, error: extractionError('invalid_context', key) }
    if (!row.ok) return { ok: false, error: row.error }
    const { blueprint, reading: { refersTo }, saving } = row.bound.context
    sourceRevision.push(...saving.sourceRevision ?? [])
    if (refersTo) comparedWith.push(refersTo.relationship)
    if (saving.trail) trails.set(key, { blueprint: blueprint.name, trail: saving.trail })
    if (saving.citations) evidenceObjects.add(saving.citations.object)
    for (const [object, field] of Object.entries(saving.sourceLink ?? {})) links.set(object, field)
    const declared = saving.parties
    if (declared) {
      if (register && register !== declared.register) return { ok: false, error: extractionError('invalid_context', key) }
      register = declared.register
      for (const target of declared.relationships) relationships.add(target)
    }
    for (const [name, id] of Object.entries(installed.blueprint(blueprint.id)?.ids ?? {})) ids.set(name, id)
  }
  let source
  if (request.source) {
    const { file, library } = request.source
    if (file.revision !== proposal.revision) return { ok: false, error: extractionError('invalid_source', 'revision') }
    const values = library.values(file)
    const target = destination(installed, library, Object.keys(values))
    if (!target || values[library.revision] !== file.revision) {
      return { ok: false, error: extractionError('library_unavailable', library.blueprint.name) }
    }
    let excerpt
    if (library.excerpt && evidenceObjects.size) {
      const blueprint = installed.blueprint(library.blueprint.id)
      const actionId = blueprint?.ids[library.excerpt.action]
      const propPrefix = library.object.replace(/^object:/, 'property:') + '.'
      const relPrefix = library.object.replace(/^object:/, 'relationship:') + '.'
      const sample = library.excerpt.values({ file, record: { object: library.object, key: 'sample' }, startPage: 1, endPage: 1 })
      if (!blueprint || !actionId || !blueprint.ids[relPrefix + library.excerpt.parent] ||
          !Object.keys(sample).every(name => blueprint.ids[propPrefix + name])) {
        return { ok: false, error: extractionError('library_unavailable', library.blueprint.name) }
      }
      excerpt = { file, actionId, parent: library.excerpt.parent, evidenceObjects, values: library.excerpt.values }
    }
    source = { record: { object: library.object, key: 'source' }, ...target, values, links, ...(excerpt ? { excerpt } : {}) }
  }
  let parties
  if (register) {
    const target = destination(installed, register, [register.name])
    if (!target) {
      return { ok: false, error: extractionError('register_unavailable', register.blueprint.name) }
    }
    parties = { object: register.object, ...target, name: register.name, relationships }
  }
  return planSave(proposal, decisions, name => ids.get(name), { sourceRevision, comparedWith, trails, source, parties })
}

/** Save a prepared plan in one batch. A refusal names the record that failed. */
export async function commitSave(
  batch: RecordBatch,
  requestId: string,
  plan: SavePlan,
  document?: StoredDocument,
): Promise<Result<readonly SavedRecord[]>> {
  const saved = await batch.save(requestId, plan.steps, document)
  if (!saved.ok) {
    const record = saved.error.step ? plan.records[saved.error.step] : undefined
    return { ok: false, error: extractionError('save_refused', record ? record.object + ' ' + record.key : undefined, saved.error) }
  }
  const rows = Object.entries(plan.records).flatMap(([ref, record]) => saved.value[ref] ? [{ record, ...saved.value[ref] }] : [])
  return { ok: true, value: [
    ...rows.map(({ record, id }) => ({ record, id })),
    ...rows.flatMap(({ record, opened }) =>
      opened ? [{ record: { object: opened.object, key: record.key }, id: opened.id, openedBy: record }] : []),
  ] }
}
