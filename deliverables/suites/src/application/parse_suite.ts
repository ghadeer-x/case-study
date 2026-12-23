/**
 * Parse explicit Suite inputs in stable path order. No filesystem access or directory discovery.
 * @module
 */
import { readSource } from '#adapters/yaml/reader'
import { diagnostic, type SuiteSource, type ParsedDocument, type SuiteResult, type SuiteDiagnostic } from '#domain/model'

const kinds = { blueprints: 'blueprint', modules: 'module', applications: 'application' } as const
const sourcePath = /^([a-z][a-z0-9_]*)\/(?:shared\.yaml|(blueprints|modules|applications)\/[a-z][a-z0-9_]*\.ya?ml|messages\/(en|ar)\.json)$/
const maxFile = 1_048_576
const maxBatch = 8 * maxFile

export function parseSuite(sources: readonly SuiteSource[]): SuiteResult<readonly ParsedDocument[]> {
  if (!sources.length) return { ok: false, errors: [diagnostic('', 'empty_suite', 'Supply at least one definition')] }
  if (sources.length > 1024 || sources.reduce((size, file) => size + file.text.length, 0) > maxBatch) {
    return { ok: false, errors: [diagnostic('', 'suite_too_large', 'Too many files or too much input text')] }
  }
  const documents: ParsedDocument[] = []
  const errors: SuiteDiagnostic[] = []
  const paths = new Set<string>()
  const files = sources.map(({ path, text }) => ({ path: path.replace(/^definitions\//, ''), text }))
  for (const file of files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)) {
    const { path } = file
    const match = sourcePath.exec(path)
    if (!match) {
      errors.push(diagnostic(path, 'invalid_path', 'Expected a definition or message catalog path'))
      continue
    }
    if (paths.has(path)) {
      errors.push(diagnostic(path, 'duplicate_path', 'The same source path was supplied twice'))
      continue
    }
    paths.add(path)
    if (file.text.length > maxFile) {
      errors.push(diagnostic(path, 'source_too_large', 'Source exceeds the file size limit'))
      continue
    }
    const [, suite, folder, locale] = match
    const decoded = readSource(file)
    if (!decoded.ok) {
      errors.push(...decoded.errors)
      continue
    }
    const kind = locale ? 'messages' : folder ? kinds[folder as keyof typeof kinds] : 'shared'
    const declared = decoded.value.data[kind]
    const name = kind === 'shared' ? 'shared' : locale ? suite + '.' + locale : typeof declared === 'string' ? declared : ''
    documents.push({ path, kind, name, ...decoded.value })
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: documents }
}
