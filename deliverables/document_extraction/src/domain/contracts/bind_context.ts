/**
 * Bind a registered context to the blueprint that is installed now, resolving every target to its permanent ID.
 *
 * Rules:
 * - Check permission first, so a person without it learns nothing about the installed model. (suite_implementation_plan.md)
 * - A missing or renamed member makes the context unavailable. A label change leaves the binding intact.
 * - A record must hold what the blueprint requires, except what saving fills. The blueprint decides, not a rule.
 * - Each target's object is bound too, so a proposal can name the records it creates.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import type { ExtractionContext } from '#domain/contracts/extraction_context'
import { parseTarget } from '#domain/contracts/validate_context'

export type InstalledBlueprint = Readonly<{
  ids: Readonly<Record<string, string>>
  /** Value type by permanent property ID. */ propertyTypes: Readonly<Record<string, string>>
  /** Members a record must hold, by object: `object:facilities.agreement` → `property:facilities.agreement.title`. */
  required: Readonly<Record<string, readonly string[]>>
  /** Objects a record usually has at least one of, by object: `object:facilities.agreement` → `object:facilities.covenant`. */
  expected: Readonly<Record<string, readonly string[]>>
}>

export type BoundContext = Readonly<{
  context: ExtractionContext
  /** Qualified target or object name → permanent ID. */ ids: ReadonlyMap<string, string>
  /** Members a proposed record needs from the document or a person, by object. */ required: InstalledBlueprint['required']
  expected: InstalledBlueprint['expected']
}>

export function bindContext(context: ExtractionContext, installed: InstalledBlueprint | undefined,
    mayPropose: boolean): Result<BoundContext> {
  if (!mayPropose) return refused('forbidden', context.key)
  if (!installed) return refused('unknown_blueprint', context.key)
  const { reading, saving } = context
  const ids = new Map<string, string>()
  const targets = [...reading.extractors, ...reading.resolvers].map(rule => rule.targets)
  for (const group of [...targets, saving.sourceRevision ?? [], saving.parties?.relationships ?? []]) {
    for (const target of group) {
      const parts = parseTarget(target)
      const object = parts && `object:${parts.blueprint}.${parts.object}`
      const id = installed.ids[target], objectId = object && installed.ids[object]
      if (!id || !object || !objectId) return refused('unknown_target', target)
      if (saving.sourceRevision?.includes(target) && installed.propertyTypes[id] !== 'revision_ref') {
        return refused('unknown_target', target)
      }
      ids.set(target, id)
      ids.set(object, objectId)
    }
  }
  const { refersTo } = reading
  const named = refersTo ? [refersTo.object, ...Object.keys(refersTo.with)] : []
  if (refersTo && !installed.ids[refersTo.relationship]) return refused('unknown_target', refersTo.relationship)
  for (const object of [...Object.keys(saving.sourceLink ?? {}), ...named]) {
    if (!installed.ids[object]) return refused('unknown_target', object)
    ids.set(object, installed.ids[object])
  }
  const required = Object.fromEntries(Object.entries(installed.required).map(([object, targets]) =>
    [object, targets.filter(target => !saving.sourceRevision?.includes(target))]))
  return { ok: true, value: { context, ids, required, expected: installed.expected } }
}
