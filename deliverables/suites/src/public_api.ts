/** In-memory Suite authoring for editors, CI and release preparation. @module */
export { parseSuite } from '#application/parse_suite'
export { validateSuite, type ValidatedSuite } from '#application/validate_suite'
export { compileSuite } from '#application/compile_suite'
export type { SuiteSource, SuiteResult, SuiteDiagnostic, ParsedDocument, SourceLocation } from '#domain/model'
export type { CompiledDefinition, CompiledSuite, DefinitionGraph } from '@a27/ontology-sdk/release'
