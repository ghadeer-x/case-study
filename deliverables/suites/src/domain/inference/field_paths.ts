/**
 * Derive readable field paths from declarations. A module gets its own bindings.
 * Implicit fields never receive an ordinary property ID.
 * @module
 */
import { intrinsicFields } from '@a27/ontology-sdk/release'
import type { GraphBuilder } from '#domain/graph/graph_builder'
import type { Mapping, Report, SuiteDocument } from '#domain/model'

type Field = { node?: string, targets: readonly string[] }

export class FieldPaths {
  private readonly fields = new Map<string, Field>()

  private readonly graph: GraphBuilder
  private readonly report: Report
  private readonly parent?: FieldPaths

  constructor(graph: GraphBuilder, report: Report, parent?: FieldPaths) {
    this.graph = graph
    this.report = report
    this.parent = parent
  }

  private lookup(path: string): Field | undefined {
    return this.fields.get(path) ?? this.parent?.lookup(path)
  }

  builtins(owner: string, object: Mapping) {
    for (const name of intrinsicFields(object)) this.fields.set(owner + '.' + name, { targets: [] })
  }

  declare(doc: SuiteDocument, at: string, path: string, node: string, targets: readonly string[] = []) {
    if (this.lookup(path)) {
      this.report(doc, at, 'duplicate_field', `Field ${path} is already defined.`)
      return
    }
    this.fields.set(path, { node, targets })
  }

  bind(path: string, targets: readonly string[]) {
    this.fields.set(path, { node: 'relationship:' + path, targets })
  }

  inverse(doc: SuiteDocument, at: string, relationship: string, source: string, name: string, targets: readonly string[]) {
    for (const owner of targets) {
      const path = owner + '.' + name
      const id = 'inverse:' + (doc.kind === 'module' ? doc.name + '.' : '') + path
      this.declare(doc, at, path, id, [source])
      this.graph.node(id, 'inverse', doc, at)
      this.graph.edge('object:' + owner, 'has', id)
      this.graph.edge(id, 'inverse_of', relationship)
      this.graph.edge(id, 'targets', 'object:' + source)
    }
  }
}
