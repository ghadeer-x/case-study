/**
 * Ask a person for what the blueprint needs and no rule found, so nothing required goes missing in silence.
 *
 * Rules:
 * - Every proposed record needs each member its object requires. One that no rule mentioned becomes a missing term.
 * - A record that others link to is proposed too, even when no rule found any of its own terms.
 * - A record whose object expects others, such as an agreement with covenants, asks once for each kind not found.
 * @module
 */
import type { BoundContext } from '#domain/contracts/bind_context'
import type { RecordKey } from '#domain/contracts/candidate'
import type { Stamped } from '#domain/engine/proposal'

export function unmetRequirements(rows: readonly Stamped[], { context, required, expected }: BoundContext): Stamped[] {
  const records = new Map<string, RecordKey>(), mentioned = new Set<string>()
  const id = (record: RecordKey) => record.object + '#' + record.key
  for (const { candidate } of rows) {
    records.set(id(candidate.record), candidate.record)
    if (candidate.kind === 'link') records.set(id(candidate.to), candidate.to)
    mentioned.add(id(candidate.record) + '|' + candidate.target)
  }
  const objects = new Set([...records.values()].map(record => record.object))
  const provenance = { context: context.key, rule: 'blueprint:' + context.blueprint.name, stage: 'blueprint' } as const
  return [...records.values()].flatMap(record => [
    ...(required[record.object] ?? []).filter(target => !mentioned.has(id(record) + '|' + target)),
    ...(expected[record.object] ?? []).filter(object => !objects.has(object)),
  ].map((target): Stamped => ({ candidate: { kind: 'gap', record, target, gap: 'missing' }, provenance })))
}
