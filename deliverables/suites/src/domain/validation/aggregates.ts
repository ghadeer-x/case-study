/**
 * Check which records form an aggregate: a root and the members whose rules must hold together in one change.
 * Rules:
 * - A member says so once, on its required link to one record: its root or another member. The link may sit in the
 *   member's blueprint or in a module, because an aggregate can cross modules.
 * - A record joins at most one aggregate, and following the links always ends at a root, never back where it started.
 * - Which rules hold across an aggregate is code. The Suite only says who belongs.
 * @module
 */
import { entries, pointer, type Report, type SuiteDocument } from '#domain/model'

type Membership = { doc: SuiteDocument; at: string; target: string }

/** Each member object, by its full name, with the record its aggregate link points at. */
export function aggregateLinks(documents: readonly SuiteDocument[], report?: Report) {
  const members = new Map<string, Membership>()
  const join = (doc: SuiteDocument, at: string, object: string, relation: Record<string, unknown>, target: string | undefined) => {
    if (relation.aggregate !== true) return
    if (!target || relation.cardinality !== 'many_to_one' || relation.optional === true) {
      return report?.(doc, at, 'invalid_aggregate', `${object} must join its aggregate through a required link to one record.`)
    }
    if (members.has(object)) return report?.(doc, at, 'invalid_aggregate', `${object} already belongs to an aggregate.`)
    members.set(object, { doc, at, target })
  }
  for (const doc of documents) {
    if (doc.kind === 'blueprint') {
      for (const [name, object] of entries(doc.data.objects)) {
        for (const [field, relation] of entries(object.relationships)) {
          join(doc, pointer('objects', name, 'relationships', field, 'aggregate'), doc.name + '.' + name, relation,
            typeof relation.target === 'string' ? doc.name + '.' + relation.target : undefined)
        }
      }
    } else if (doc.kind === 'module') {
      for (const [field, link] of entries(doc.data.relationships)) {
        join(doc, pointer('relationships', field, 'aggregate'), String(link.object), link, typeof link.target === 'string' ? link.target : undefined)
      }
    }
  }
  return members
}

/** The root of each member's aggregate, or nothing when its links come back to where they started. */
export function aggregateRoot(members: ReadonlyMap<string, Membership>, object: string): string | undefined {
  const seen = new Set<string>()
  let current = object
  while (members.has(current)) {
    if (seen.has(current)) return
    seen.add(current)
    current = members.get(current)!.target
  }
  return current
}

export function validateAggregates(documents: readonly SuiteDocument[], report: Report) {
  const members = aggregateLinks(documents, report)
  for (const [object, { doc, at }] of members) {
    if (!aggregateRoot(members, object)) report(doc, at, 'invalid_aggregate', `${object} would be a member of its own aggregate.`)
  }
}
