/**
 * Resolve the full document set in dependency order. Each application reads only its root.
 * @module
 */
import type { GraphBuilder } from '#domain/graph/graph_builder'
import { documentId, list, mapping, pointer, strings, type Report, type SuiteDocument } from '#domain/model'
import { Catalog } from '#domain/resolution/catalog'
import { resolveModule, type Scope } from '#domain/resolution/module'

function resolveApplication(doc: SuiteDocument, catalog: Catalog, modules: Map<string, Scope>) {
  const { graph, report } = catalog
  const id = documentId(doc)
  const name = String(doc.data.root)
  const scope = modules.get(name)
  const blueprint = graph.has('blueprint:' + name)
  if (scope && blueprint) return report(doc, '/root', 'ambiguous_root', `Both a module and a blueprint are named ${name}.`)
  if (!catalog.refer(doc, '/root', id, 'root', (scope ? 'module:' : 'blueprint:') + name)) return
  const { blueprints } = scope ?? { blueprints: [name] }
  if (!scope) {
    for (const [path, link] of catalog.abstractLinks) {
      if (path.startsWith(name + '.') && !link.local.length) {
        report(doc, '/root', 'missing_binding', `Application ${doc.name} requires a module binding for ${path}.`)
      }
    }
  }

  const sources = mapping(doc.data.sources)
  for (const [key, value] of Object.entries(sources)) {
    const at = pointer('sources', key)
    if (!blueprints.includes(key)) report(doc, at, 'invalid_binding', `${key} is outside ${name}.`)
    else catalog.refer(doc, at, id, 'uses', 'source:' + value)
  }
  for (const key of blueprints) {
    if (!Object.hasOwn(sources, key)) report(doc, '/sources', 'missing_source', `Missing source for ${key}.`)
  }
}

/** A binding marked `suite_wide` holds in every module of its Suite that does not bind the link itself. One per link. */
function indexSuiteBindings(doc: SuiteDocument, catalog: Catalog) {
  const suite = doc.path.split('/')[0]
  list(doc.data.bindings).forEach((value, index) => {
    const binding = mapping(value)
    if (binding.suite_wide !== true) return
    const path = String(binding.relationship)
    const known = catalog.suiteBindings.get(suite) ?? new Map()
    const other = known.get(path)
    if (other) {
      return catalog.report(doc, pointer('bindings', index, 'suite_wide'), 'invalid_binding',
        `${other.module} already binds ${path} for the whole Suite.`)
    }
    known.set(path, { module: doc.name, targets: strings(binding.targets) })
    catalog.suiteBindings.set(suite, known)
  })
}

export function resolveDefinitions(documents: readonly SuiteDocument[], graph: GraphBuilder, report: Report): void {
  const catalog = new Catalog(graph, report)
  const modules = new Map<string, Scope>()
  for (const doc of documents) {
    if (doc.kind === 'shared' || doc.kind === 'blueprint') catalog.index(doc)
  }
  for (const doc of documents) if (doc.kind === 'blueprint') catalog.resolveObjects(doc)
  for (const doc of documents) if (doc.kind === 'module') indexSuiteBindings(doc, catalog)
  for (const doc of documents) {
    if (doc.kind === 'module') modules.set(doc.name, resolveModule(doc, catalog))
  }
  for (const doc of documents) if (doc.kind === 'application') resolveApplication(doc, catalog, modules)
}
