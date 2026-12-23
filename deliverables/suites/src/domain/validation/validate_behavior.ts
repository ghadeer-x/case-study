/**
 * Resolve each definition against the complete input set. Grant membership requires
 * roles before profiles.
 * @module
 */
import type { GraphBuilder } from '#domain/graph/graph_builder'
import type { Report, SuiteDocument } from '#domain/model'
import { BehaviorReferences } from '#domain/validation/behavior_references'
import { validateLifecycle } from '#domain/validation/lifecycle'
import { validateGroups, validateValueTypes, valueTypesIn } from '#domain/validation/groups'
import { validateAggregates } from '#domain/validation/aggregates'
import { validateModule, validateRoles } from '#domain/validation/permissions'

export function validateBehavior(documents: readonly SuiteDocument[], graph: GraphBuilder, report: Report) {
  const refs = new BehaviorReferences(graph, report)
  for (const doc of documents) refs.index(doc)
  const valueTypes = valueTypesIn(documents)
  for (const doc of documents) {
    if (doc.kind === 'shared') validateValueTypes(doc, report)
    if (doc.kind === 'blueprint') validateGroups(doc, valueTypes, report)
    if (doc.kind === 'blueprint') validateRoles(doc, refs)
    if (doc.kind === 'blueprint' || doc.kind === 'module') validateLifecycle(doc, refs)
  }
  for (const doc of documents) if (doc.kind === 'module') validateModule(doc, refs)
  validateAggregates(documents, report)
}
