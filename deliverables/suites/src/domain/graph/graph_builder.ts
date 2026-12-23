/** Collect a definition graph and refuse unresolved endpoints before exposing it. @module */
import type { DefinitionEdge, DefinitionGraph, DefinitionNode } from '@a27/ontology-sdk/release'
import type { Report, SuiteDocument } from '#domain/model'

export class GraphBuilder {
  private readonly nodes = new Map<string, DefinitionNode>()
  private readonly edges = new Map<string, DefinitionEdge>()
  private readonly documents = new Map<string, SuiteDocument>()

  private readonly report: Report

  constructor(report: Report) {
    this.report = report
  }

  node(id: string, kind: string, doc: SuiteDocument, pointer: string): void {
    const existing = this.nodes.get(id)
    if (existing) {
      if (existing.path !== doc.path || existing.pointer !== pointer) {
        this.report(doc, pointer, 'duplicate_definition', 'Already declared ' + id + ' in ' + existing.path)
      }
      return
    }
    this.documents.set(doc.path, doc)
    this.nodes.set(id, { id, kind, path: doc.path, pointer })
  }

  has(id: string): boolean {
    return this.nodes.has(id)
  }

  edge(from: string, kind: string, to: string): void {
    this.edges.set(JSON.stringify([from, kind, to]), { from, kind, to })
  }

  finish(): DefinitionGraph {
    const edges: DefinitionEdge[] = []
    for (const [key, edge] of [...this.edges].sort(([a], [b]) => compare(a, b))) {
      const source = this.nodes.get(edge.from)
      const target = this.nodes.get(edge.to)
      if (source && target) {
        edges.push(edge)
        continue
      }
      const endpoint = source ?? target
      const doc = endpoint && this.documents.get(endpoint.path)
      if (!doc) throw new Error('Missing both endpoints for definition graph edge ' + key)
      this.report(doc, endpoint.pointer, 'unknown_reference', 'Unresolved ' + (source ? edge.to : edge.from))
    }
    return { nodes: [...this.nodes.values()].sort((a, b) => compare(a.id, b.id)), edges }
  }
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
