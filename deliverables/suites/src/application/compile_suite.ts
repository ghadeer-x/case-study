/** Compile the entire submission or return source diagnostics without a partial artifact. @module */
import type { CompiledSuite } from '@a27/ontology-sdk/release'
import { validateSuite } from '#application/validate_suite'
import { compile } from '#domain/compilation/compile'
import type { SuiteResult, SuiteSource } from '#domain/model'

export function compileSuite(sources: readonly SuiteSource[]): SuiteResult<CompiledSuite> {
  const result = validateSuite(sources)
  if (!result.ok) return result
  const { documents, graph } = result.value
  return { ok: true, value: compile(documents, graph) }
}
