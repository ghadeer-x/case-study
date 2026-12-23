/**
 * Decode YAML 1.2 mappings and JSON catalogs into data with JSON Pointer locations.
 * Only scalar string keys and finite JSON values cross the adapter.
 * @module
 */
import { isMap, isScalar, isSeq, LineCounter, parseDocument } from 'yaml'
import { diagnostic, pointer, type Mapping, type SourceLocation, type SuiteResult, type SuiteSource } from '#domain/model'

type Decoded = { data: Mapping, locations: Record<string, SourceLocation> }
const maxDepth = 64
const maxNodes = 100_000

export function readSource({ path, text }: SuiteSource): SuiteResult<Decoded> {
  const lines = new LineCounter()
  const locations: Record<string, SourceLocation> = {}
  const locate = (offset: number): SourceLocation => {
    const { line, col } = lines.linePos(offset)
    return { line, column: col }
  }
  let count = 0
  let current = ''
  function read(node: unknown, key: string, depth: number): unknown {
    current = key
    if (depth > maxDepth || ++count > maxNodes) throw new Error('Definition exceeds the nesting or node limit')
    if (node === null) return null
    if (!isScalar(node) && !isMap(node) && !isSeq(node)) throw new Error('Aliases are not allowed')
    if (node.range) locations[key] = locate(node.range[0])
    if (node.tag || node.anchor) throw new Error('Explicit tags and anchors are not allowed')
    if (isScalar(node)) {
      const value = node.value
      if (value === null || typeof value === 'boolean' || typeof value === 'string') return value
      if (typeof value === 'number' && Number.isFinite(value) &&
        (!Number.isInteger(value) || Number.isSafeInteger(value))) return value
      throw new Error('Expected a finite JSON scalar within the supported range')
    }
    if (isSeq(node)) return node.items.map((item, i) => read(item, key + pointer(i), depth + 1))
    const result: Record<string, unknown> = Object.create(null)
    for (const pair of node.items) {
      if (!isScalar(pair.key) || typeof pair.key.value !== 'string' || pair.key.tag || pair.key.anchor) {
        throw new Error('Expected a plain string key')
      }
      const name = pair.key.value
      if (name === '<<' || name === '__proto__' || name === 'constructor' || name === 'prototype' || Object.hasOwn(result, name)) {
        throw new Error('Ambiguous mapping key')
      }
      result[name] = read(pair.value, key + pointer(name), depth + 1)
    }
    return result
  }
  try {
    const parsed = parseDocument(text, {
      version: '1.2', schema: 'core', uniqueKeys: true, stringKeys: true,
      strict: true, prettyErrors: false, lineCounter: lines,
    })
    const problem = parsed.errors[0] ?? parsed.warnings[0]
    if (problem) {
      const code = problem.code === 'DUPLICATE_KEY' ? 'duplicate_key' : (path.endsWith('.json') ? 'invalid_json' : 'invalid_yaml')
      return { ok: false, errors: [diagnostic(path, code, problem.message, '', locate(problem.pos[0]))] }
    }
    if (parsed.directives.yaml.version !== '1.2') throw new Error('Expected YAML 1.2')
    if (!isMap(parsed.contents)) throw new Error('Expected a mapping at the root')
    // Enforce depth and node caps before strict JSON syntax validation to prevent stack exhaustion.
    const data = read(parsed.contents, '', 0) as Mapping
    if (path.endsWith('.json')) JSON.parse(text)
    return { ok: true, value: { data, locations } }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid source'
    const code = path.endsWith('.json') ? 'invalid_json' : 'invalid_yaml'
    return { ok: false, errors: [diagnostic(path, code, message, current, locations[current])] }
  }
}
