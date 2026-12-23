/** Validate the complete source set before returning its graph and source documents. @module */
import type { DefinitionGraph } from '@a27/ontology-sdk/release'
import { validateShape } from '#adapters/ajv/validator'
import { parseSuite } from '#application/parse_suite'
import { GraphBuilder } from '#domain/graph/graph_builder'
import { diagnostic, documentId, type ParsedDocument, type Report, type SuiteDiagnostic,
  type SuiteResult, type SuiteSource } from '#domain/model'
import { resolveDefinitions } from '#domain/resolution/resolve_definitions'
import { validateBehavior } from '#domain/validation/validate_behavior'
import { validateSourceSet } from '#domain/validation/source_set'
import { validateWording } from '#domain/validation/wording'

export type ValidatedSuite = Readonly<{ documents: readonly ParsedDocument[], graph: DefinitionGraph }>

export function validateSuite(sources: readonly SuiteSource[]): SuiteResult<ValidatedSuite> {
  const parsed = parseSuite(sources)
  if (!parsed.ok) return parsed
  const documents = parsed.value
  const lookup = new Map(documents.map(doc => [doc.path, doc.locations]))
  const errors: SuiteDiagnostic[] = []
  const report: Report = (doc, pointer, code, message) => {
    const locations = lookup.get(doc.path)
    let at = pointer
    while (at && !locations?.[at]) at = at.slice(0, Math.max(0, at.lastIndexOf('/')))
    errors.push(diagnostic(doc.path, code, message, pointer, locations?.[at]))
  }

  for (const doc of documents) validateShape(doc, report)
  if (errors.length) return { ok: false, errors }
  validateSourceSet(documents, report)
  if (errors.length) return { ok: false, errors }

  const definitions = documents.filter(doc => doc.kind !== 'messages')
  const builder = new GraphBuilder(report)
  for (const doc of definitions) builder.node(documentId(doc), doc.kind, doc, '')
  resolveDefinitions(definitions, builder, report)
  validateBehavior(definitions, builder, report)
  const graph = builder.finish()
  // Wording is judged once the structure holds, so one misspelled reference does not hide behind missing labels.
  if (!errors.length) validateWording(documents, report)
  return errors.length ? { ok: false, errors } : { ok: true, value: { documents, graph } }
}
