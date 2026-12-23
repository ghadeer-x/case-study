/**
 * Index declared behavior before resolving references so file order cannot change grants.
 * @module
 */
import { documentId, entries, mapping, pointer, strings, type Mapping, type Report, type SuiteDocument } from '#domain/model'
import type { GraphBuilder } from '#domain/graph/graph_builder'

export class BehaviorReferences {
  readonly actions = new Map<string, string>()
  readonly readPermissions = new Map<string, string>()
  readonly objects = new Map<string, Mapping>()
  readonly grants = new Map<string, Set<string>>()

  readonly graph: GraphBuilder
  readonly report: Report

  constructor(graph: GraphBuilder, report: Report) {
    this.graph = graph
    this.report = report
  }

  index(doc: SuiteDocument) {
    const owner = documentId(doc)
    const declare = (kind: string, name: string, path: string, parent = owner) => {
      const id = kind + ':' + doc.name + '.' + name
      this.graph.node(id, kind, doc, path)
      this.graph.edge(parent, 'declares', id)
      return id
    }
    for (const [name, object] of entries(doc.data.objects)) {
      const type = doc.name + '.' + name
      this.objects.set(type, object)
      strings(object.read_permissions).forEach((member, i) => {
        const path = pointer('objects', name, 'read_permissions', i)
        const key = doc.name + '.' + member
        if (member === 'read' || this.actions.has(key) || this.readPermissions.has(key)) {
          this.report(doc, path, 'ambiguous_permission', 'Repeated permission name ' + key)
        } else {
          this.readPermissions.set(key, declare('read_permission', name + '.' + member, path, 'object:' + type))
        }
      })
      for (const kind of ['action', 'state', 'condition']) {
        for (const [member] of entries(object[kind + 's'])) {
          const path = pointer('objects', name, kind + 's', member)
          const id = declare(kind, name + '.' + member, path, 'object:' + type)
          if (kind === 'action') {
            const key = doc.name + '.' + member
            if (member === 'read' || this.readPermissions.has(key)) this.report(doc, path, 'ambiguous_permission', 'Repeated permission name ' + key)
            if (this.actions.has(key)) this.report(doc, path, 'ambiguous_action', 'Repeated permission name ' + key)
            else this.actions.set(key, id)
          }
        }
      }
    }
    for (const kind of ['role', 'profile']) {
      const group = kind + 's'
      for (const [name] of entries(doc.data[group])) {
        this.grants.set(declare(kind, name, pointer(group, name)), new Set())
      }
    }
  }

  link(doc: SuiteDocument, path: string, from: string, kind: string, target: string) {
    if (!this.graph.has(target)) {
      this.report(doc, path, 'unknown_' + target.split(':')[0], 'Cannot resolve ' + target)
      return false
    }
    this.graph.edge(from, kind, target)
    return true
  }

  // A module may only use the blueprints it explicitly includes.
  includes(doc: SuiteDocument, name: string) {
    const blueprint = name.split('.')[0]
    return doc.kind === 'module' ? strings(doc.data.blueprints).includes(blueprint) : doc.name === blueprint
  }

  field(doc: SuiteDocument, path: string, from: string, verb: string, type: string, name: string) {
    const object = this.objects.get(type)
    const key = type + '.' + name
    const local = ['property:' + key, 'relationship:' + key].find(id => this.graph.has(id))
    if (local) return this.graph.edge(from, verb, local)
    const moduleLink = mapping(mapping(doc.data.relationships)[name])
    if (doc.kind === 'module' && moduleLink.object === type) {
      return this.link(doc, path, from, verb, 'relationship:' + doc.name + '.' + name)
    }
    // Engine fields have no property identifier and are never writable by a Suite.
    if (object && verb !== 'writes' && (name === 'id' || name === 'object_type' ||
      (name === 'user' && object.per_user) || (['state', 'state_group'].includes(name) && object.states))) {
      return this.graph.edge(from, verb, 'object:' + type)
    }
    this.report(doc, path, 'unknown_field', 'Cannot resolve field ' + key)
  }
}
