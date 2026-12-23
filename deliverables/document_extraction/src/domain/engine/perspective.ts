/**
 * Which sides of an agreement the tenant's own organization is on, from the records a person matched.
 *
 * Rules:
 * - It is derived from the decisions each time, never stored. The same organization may borrow in one agreement
 *   and lend in another.
 * - A party being created is never the tenant: the tenant's organization is already a Directory record.
 * - One record on both sides of one agreement is refused by the Suite (Facilities rule `distinct`), not here.
 * @module
 */
import type { Proposal } from '#domain/engine/proposal'
import { decisionKey, type Reference } from '#domain/engine/save_plan'

/** The party role choices (or party relationships) whose chosen record is ours. */
export function oursIn(proposal: Proposal, references: Readonly<Record<string, Reference>>, parties: ReadonlySet<string>,
    organization: string | undefined): readonly string[] {
  if (!organization) return []
  const roles: string[] = []
  for (const row of proposal.records) {
    const role = row.values.find(item => item.target.endsWith('.role') && typeof item.value === 'string')
    for (const item of row.values) {
      if (!parties.has(item.target) || references[decisionKey(row.record, item.target)] !== organization) continue
      roles.push(role && typeof role.value === 'string'
        ? role.target.replace(/^property:/, 'choice:') + '.' + role.value
        : item.target)
    }
  }
  for (const review of proposal.reviews) {
    if (!parties.has(review.target) || references[decisionKey(review.record, review.target)] !== organization) continue
    roles.push(review.target)
  }
  return roles
}
