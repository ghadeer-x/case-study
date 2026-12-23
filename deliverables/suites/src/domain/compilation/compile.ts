/** Freeze validated Suite definitions and bindings for the runtime. @module */
import type { CompiledDefinition, CompiledSuite, DefinitionGraph } from '@a27/ontology-sdk/release'
import type { ParsedDocument } from '#domain/model'

function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

// The application supplies freshly parsed documents only after successful schema and graph checks.
export function compile(documents: readonly ParsedDocument[], graph: DefinitionGraph): CompiledSuite {
  const definitions: CompiledDefinition[] = []
  const catalogs: CompiledSuite['catalogs'][number][] = []
  for (const { path, kind, name, data } of documents) {
    if (kind === 'messages') {
      const [suite, locale] = name.split('.')
      catalogs.push({ suite, locale: locale as 'en' | 'ar', messages: data as Readonly<Record<string, string>> })
      continue
    }
    definitions.push({
      path, kind, name, format: 1,
      data: data as CompiledDefinition['data'],
    })
  }
  return freeze({ definitions, catalogs, graph })
}
