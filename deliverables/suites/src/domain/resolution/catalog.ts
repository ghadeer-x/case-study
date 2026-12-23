/**
 * Resolve declarations by their qualified names before modules can bind them.
 * @module
 */
import { intrinsicFields, intrinsicFieldType, interfaceValueType, validInterfaceField } from '@a27/ontology-sdk/release'
import type { GraphBuilder } from '#domain/graph/graph_builder'
import { FieldPaths } from '#domain/inference/field_paths'
import { documentId, entries, mapping, names, pointer, strings, type Mapping, type Report, type SuiteDocument } from '#domain/model'

export class Catalog {
  readonly fields: FieldPaths
  readonly objects = new Map<string, Mapping>()
  private readonly interfaces = new Map<string, Map<string, Mapping>>()
  readonly abstractLinks = new Map<string, { contract: string, owner: string, local: string[], inverse?: string }>()
  /** Bindings a module declares for its whole Suite, by Suite and then link. Another module may still bind the link itself. */
  readonly suiteBindings = new Map<string, Map<string, Readonly<{ module: string, targets: string[] }>>>()

  readonly graph: GraphBuilder
  readonly report: Report

  constructor(graph: GraphBuilder, report: Report) {
    this.graph = graph
    this.report = report
    this.fields = new FieldPaths(graph, report)
  }

  declare(doc: SuiteDocument, at: string, kind: string, name: string, owner = documentId(doc)) {
    const id = kind + ':' + name
    this.graph.node(id, kind, doc, at)
    this.graph.edge(owner, 'declares', id)
    return id
  }

  refer(doc: SuiteDocument, at: string, owner: string, kind: string, target: string) {
    if (!this.graph.has(target)) {
      this.report(doc, at, 'unknown_reference', 'Cannot resolve ' + target)
      return false
    }
    this.graph.edge(owner, kind, target)
    return true
  }

  index(doc: SuiteDocument) {
    for (const [name] of entries(doc.data.data_sources)) this.declare(doc, pointer('data_sources', name), 'source', name)
    for (const [name] of entries(doc.data.state_groups)) this.declare(doc, pointer('state_groups', name), 'state_group', name)
    for (const [name, contract] of entries(doc.data.interfaces)) {
      const id = this.declare(doc, pointer('interfaces', name), 'interface', name)
      const fields = new Map<string, Mapping>(entries(contract.properties))
      this.interfaces.set(name, fields)
      for (const [field, declaration] of fields) {
        const at = pointer('interfaces', name, 'properties', field)
        if (!validInterfaceField(field, declaration)) {
          const type = intrinsicFieldType(field)
          this.report(doc, at, 'invalid_interface_field', type
            ? `Engine field ${field} must be a required single ${type} value.`
            : `Only engine identifiers can declare uuid. Check ${name}.${field}.`)
        }
        this.fields.declare(doc, at, id + '.' + field, id)
      }
    }
    for (const [name, object] of entries(doc.data.objects)) {
      const qualified = doc.name + '.' + name
      const id = this.declare(doc, pointer('objects', name), 'object', qualified)
      this.objects.set(qualified, object)
      this.fields.builtins(qualified, object)
      for (const [field] of entries(object.properties)) {
        const at = pointer('objects', name, 'properties', field)
        const path = qualified + '.' + field
        this.fields.declare(doc, at, path, this.declare(doc, at, 'property', path, id))
      }
    }
  }

  private conform(doc: SuiteDocument, at: string, name: string, object: Mapping, contract: string) {
    if (!this.refer(doc, at, 'object:' + name, 'implements', 'interface:' + contract)) return
    const intrinsic = intrinsicFields(object)
    for (const [field, expected] of this.interfaces.get(contract)!) {
      const property = mapping(mapping(object.properties)[field])
      if (!interfaceValueType(field, expected, intrinsic, property)) {
        this.report(doc, at, 'invalid_implementation', `${name} does not supply ${contract}.${field}.`)
      }
    }
  }

  /** A record belongs to at most one other record, through one required link to one object. */
  private containment(doc: SuiteDocument, name: string, object: Mapping) {
    const owner = doc.name + '.' + name
    const containing = entries(object.relationships).filter(([, relation]) => relation.contains === true)
    containing.forEach(([field, relation], index) => {
      const at = pointer('objects', name, 'relationships', field, 'contains')
      if (index > 0) return this.report(doc, at, 'invalid_containment', `${owner} already belongs to the record its ${containing[0][0]} points at.`)
      if (typeof relation.target !== 'string' || relation.cardinality !== 'many_to_one' || relation.optional === true) {
        this.report(doc, at, 'invalid_containment', `${owner}.${field} must be a required link to one object to hold its record.`)
      }
    })
    // Following what each record belongs to must end, never come back to where it started.
    const seen = new Set<string>([name])
    let current = containing[0]?.[1].target
    while (typeof current === 'string' && !(seen.has(current) && current !== name)) {
      if (current === name) {
        return this.report(doc, pointer('objects', name, 'relationships', containing[0][0], 'contains'), 'invalid_containment',
          `${owner} would belong to itself.`)
      }
      seen.add(current)
      current = entries(mapping(mapping(doc.data.objects)[current]).relationships)
        .find(([, relation]) => relation.contains === true)?.[1].target
    }
  }

  resolveObjects(doc: SuiteDocument) {
    for (const [name, object] of entries(doc.data.objects)) {
      const owner = doc.name + '.' + name
      strings(object.implements).forEach((contract, index) =>
        this.conform(doc, pointer('objects', name, 'implements', index), owner, object, contract))
      for (const [field, relation] of entries(object.relationships)) {
        const at = pointer('objects', name, 'relationships', field)
        const path = owner + '.' + field
        const id = this.declare(doc, at, 'relationship', path, 'object:' + owner)
        let targets: string[]
        if (typeof relation.target_interface === 'string') {
          const contract = relation.target_interface
          if (!this.refer(doc, at + '/target_interface', id, 'targets', 'interface:' + contract)) continue
          targets = entries(doc.data.objects)
            .filter(([, candidate]) => strings(candidate.implements).includes(contract))
            .map(([target]) => doc.name + '.' + target)
          const inverse = typeof relation.inverse === 'string' ? relation.inverse : undefined
          this.abstractLinks.set(path, { contract, owner, local: targets, inverse })
          this.fields.declare(doc, at, path, id, ['interface:' + contract])
        } else {
          // A list of targets is a link that may point at any one of them.
          const many = Array.isArray(relation.target)
          targets = names(relation.target).map(target => doc.name + '.' + target)
          if (!targets.every((target, index) =>
            this.refer(doc, at + '/target' + (many ? '/' + index : ''), id, 'targets', 'object:' + target))) continue
          if (many && typeof relation.inverse === 'string') {
            this.report(doc, at + '/inverse', 'invalid_inverse', `${path} points at several objects, so it cannot be read backwards.`)
            continue
          }
          this.fields.declare(doc, at, path, id, targets)
        }
        if (typeof relation.inverse === 'string') this.fields.inverse(doc, at + '/inverse', id, owner, relation.inverse, targets)
      }
      this.containment(doc, name, object)
      // A field reference names a field of the record one of the object's own links points at.
      for (const [field, property] of entries(object.properties)) {
        if (property.type !== 'field_ref' || mapping(object.relationships)[String(property.of)]) continue
        this.report(doc, pointer('objects', name, 'properties', field, 'of'), 'invalid_field_ref',
          `${owner}.${field} must name one of ${name}'s links.`)
      }
    }
  }
}
