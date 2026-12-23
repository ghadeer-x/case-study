/**
 * Check the shape of an extraction context before it is registered. Needs no installed Suite.
 *
 * Rules:
 * - Report the first failure with the path of the part that failed. A refused context is not registered.
 * - Every target belongs to the context's own blueprint. (extraction_context.ts)
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import type { ExtractionContext } from '#domain/contracts/extraction_context'

const NAME = /^[a-z][a-z0-9_]*$/
const KEY = /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*$/
const TARGET = /^(property|relationship|object):([a-z][a-z0-9_]*)\.([a-z][a-z0-9_]*)(?:\.([a-z][a-z0-9_]*))?$/

export type TargetParts = Readonly<{ kind: 'property' | 'relationship' | 'object'; blueprint: string; object: string; member?: string }>

/** Split a target into its parts, or nothing when it is malformed. An object target has no member. */
export function parseTarget(target: string): TargetParts | undefined {
  const match = TARGET.exec(target)
  if (!match) return
  const [, kind, blueprint, object, member] = match
  if ((kind === 'object') !== (member === undefined)) return
  return { kind: kind as TargetParts['kind'], blueprint, object, ...(member ? { member } : {}) }
}

const version = (value: number) => Number.isInteger(value) && value > 0

export function validateContext(context: ExtractionContext): Result<ExtractionContext> {
  const { key, blueprint, reading, saving } = context
  const { documents, extractors, resolvers } = reading
  if (!KEY.test(key)) return refused('invalid_context', 'key')
  if (!blueprint.id.trim()) return refused('invalid_context', 'blueprint.id')
  if (!NAME.test(blueprint.name)) return refused('invalid_context', 'blueprint.name')
  if (!documents.length || !extractors.length) return refused('empty_context', documents.length ? 'extractors' : 'documents')

  const kinds = new Set<string>()
  for (const [at, document] of documents.entries()) {
    if (!KEY.test(document.key)) return refused('invalid_context', `documents.${at}.key`)
    if (kinds.has(document.key)) return refused('duplicate_document', `documents.${at}`)
    kinds.add(document.key)
  }

  const seen = new Set<string>()
  for (const [group, rules] of [['extractors', extractors], ['resolvers', resolvers]] as const) {
    for (const [at, rule] of rules.entries()) {
      const path = `${group}.${at}`
      if (!KEY.test(rule.key)) return refused('invalid_context', path + '.key')
      if (!version(rule.version)) return refused('invalid_version', path + '.version')
      const identity = rule.key + '@' + rule.version
      if (seen.has(identity)) return refused('duplicate_extractor', path)
      seen.add(identity)
      if (!rule.targets.length) return refused('invalid_target', path + '.targets')
      for (const [index, target] of rule.targets.entries()) {
        const parts = parseTarget(target)
        if (!parts) return refused('invalid_target', `${path}.targets.${index}`)
        if (parts.blueprint !== blueprint.name) return refused('foreign_target', `${path}.targets.${index}`)
      }
      const read = 'documents' in rule ? rule.documents : undefined
      for (const [index, kind] of (read ?? []).entries()) {
        if (!kinds.has(kind)) return refused('unknown_document', `${path}.documents.${index}`)
      }
    }
  }
  for (const [index, target] of (saving.sourceRevision ?? []).entries()) {
    const parts = parseTarget(target)
    if (!parts || parts.kind !== 'property') return refused('invalid_target', `sourceRevision.${index}`)
    if (parts.blueprint !== blueprint.name) return refused('foreign_target', `sourceRevision.${index}`)
  }
  for (const [object, field] of Object.entries(saving.sourceLink ?? {})) {
    const parts = parseTarget(object)
    if (!parts || parts.kind !== 'object' || !/^[a-z][a-z0-9_]*$/.test(field)) return refused('invalid_target', `sourceLink.${object}`)
    if (parts.blueprint !== blueprint.name) return refused('foreign_target', `sourceLink.${object}`)
  }
  if (saving.citations) {
    const parts = parseTarget(saving.citations.object)
    if (parts?.kind !== 'object' || !saving.sourceLink?.[saving.citations.object]) return refused('invalid_target', 'citations.object')
  }
  for (const [index, target] of (saving.parties?.relationships ?? []).entries()) {
    const parts = parseTarget(target)
    if (!parts || parts.kind !== 'relationship') return refused('invalid_target', `parties.relationships.${index}`)
    if (parts.blueprint !== blueprint.name) return refused('foreign_target', `parties.relationships.${index}`)
  }
  const { refersTo } = reading
  if (refersTo) {
    const relationship = parseTarget(refersTo.relationship)
    if (relationship?.kind !== 'relationship') return refused('invalid_target', 'refersTo.relationship')
    for (const target of [refersTo.relationship, refersTo.object, ...Object.keys(refersTo.with)]) {
      const parts = parseTarget(target)
      if (!parts || target !== refersTo.relationship && parts.kind !== 'object') return refused('invalid_target', 'refersTo.' + target)
      if (parts.blueprint !== blueprint.name) return refused('foreign_target', 'refersTo.' + target)
    }
  }
  for (const reason of Object.keys(reading.reasons ?? {})) if (!KEY.test(reason)) return refused('invalid_context', 'reasons.' + reason)
  return { ok: true, value: context }
}
