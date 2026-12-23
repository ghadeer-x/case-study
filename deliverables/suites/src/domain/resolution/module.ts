/**
 * Resolve contextual links without widening the source blueprint or a different module.
 * @module
 */
import { FieldPaths } from '#domain/inference/field_paths'
import { documentId, entries, list, mapping, pointer, strings, type SuiteDocument } from '#domain/model'
import type { Catalog } from '#domain/resolution/catalog'

export type Scope = { blueprints: readonly string[], fields: FieldPaths }

export function resolveModule(doc: SuiteDocument, catalog: Catalog): Scope {
  const { graph, report } = catalog
  const root = documentId(doc)
  const blueprints = strings(doc.data.blueprints)
  const fields = new FieldPaths(graph, report, catalog.fields)
  const includes = (path: string) => blueprints.includes(path.split('.')[0])
  blueprints.forEach((name, index) => {
    catalog.refer(doc, pointer('blueprints', index), root, 'includes', 'blueprint:' + name)
  })

  type Link = NonNullable<ReturnType<typeof catalog.abstractLinks.get>>
  /** Bind an interface link to objects of this module. A binding the module inherits from its Suite is the same binding. */
  const bind = (at: string, path: string, link: Link, targets: readonly string[]) => {
    const id = catalog.declare(doc, at, 'binding', doc.name + '.' + path)
    const relationship = 'relationship:' + path
    graph.edge(id, 'resolves', relationship)
    const valid: string[] = []
    targets.forEach((target, i) => {
      const object = catalog.objects.get(target)
      if (!includes(target) || !object || !strings(object.implements).includes(link.contract)) {
        return report(doc, at + '/targets/' + i, 'invalid_binding',
          `${target} must implement ${link.contract} and belong to ${doc.name}.`)
      }
      graph.edge(id, 'binds', 'object:' + target)
      graph.edge(relationship, 'binds', 'object:' + target)
      valid.push(target)
    })
    fields.bind(path, valid)
    if (link.inverse) {
      const external = valid.filter(target => !link.local.includes(target))
      fields.inverse(doc, at, relationship, link.owner, link.inverse, external)
    }
  }

  const bound = new Set<string>()
  list(doc.data.bindings).forEach((value, index) => {
    const binding = mapping(value)
    const at = pointer('bindings', index)
    const path = String(binding.relationship)
    const link = catalog.abstractLinks.get(path)
    if (!includes(path) || !link || bound.has(path)) {
      return report(doc, at + '/relationship', 'invalid_binding', `Expected an unbound interface relationship in ${doc.name}, got ${path}.`)
    }
    bound.add(path)
    bind(at, path, link, strings(binding.targets))
  })
  const inherited = catalog.suiteBindings.get(doc.path.split('/')[0])
  for (const [path, link] of catalog.abstractLinks) {
    if (!includes(path) || bound.has(path)) continue
    const suiteWide = inherited?.get(path)
    if (link.local.length) fields.bind(path, link.local)
    else if (suiteWide) bind('/blueprints', path, link, suiteWide.targets)
    else report(doc, '/bindings', 'missing_binding', `${doc.name} must bind ${path} to an implementation of ${link.contract}.`)
  }

  // A profile that reaches records through a link needs a link whose record belongs to another one.
  for (const [name, profile] of entries(doc.data.profiles)) {
    const through = mapping(profile.through)
    if (!profile.through) continue
    const at = pointer('profiles', name, 'through')
    const path = String(through.link)
    const owner = path.split('.').slice(0, 2).join('.')
    const object = catalog.objects.get(owner)
    const link = mapping(mapping(object?.relationships)[path.split('.')[2] ?? ''])
    if (!includes(path) || !object || !Object.keys(link).length) {
      report(doc, at + '/link', 'invalid_reach', `${path} is not a link of an object in ${doc.name}.`)
      continue
    }
    if (!entries(object.relationships).some(([, relation]) => relation.contains === true)) {
      report(doc, at + '/link', 'invalid_reach', `${owner} belongs to no other record, so ${name} would reach nothing.`)
    }
    for (const [property, values] of Object.entries(mapping(through.when))) {
      const choices = mapping(mapping(mapping(object.properties)[property]).choices)
      strings(values).forEach((value, i) => {
        if (!Object.hasOwn(choices, value)) {
          report(doc, at + pointer('when', property, i), 'invalid_reach', `${owner}.${property} has no choice ${value}.`)
        }
      })
    }
    // A shown link must start at a record the profile can reach: one that holds records or belongs to another.
    strings(through.shows).forEach((shown, i) => {
      const [blueprint, objectName, field] = shown.split('.')
      const from = catalog.objects.get(blueprint + '.' + objectName)
      const relations = entries(from?.relationships)
      const holds = [...catalog.objects].some(([path, object]) => path.startsWith(blueprint + '.') &&
        entries(object.relationships).some(([, relation]) => relation.contains === true && relation.target === objectName))
      if (!includes(shown) || !from || !relations.some(([name]) => name === field)) {
        report(doc, at + pointer('shows', i), 'invalid_reach', `${shown} is not a link of an object in ${doc.name}.`)
      } else if (!holds && !relations.some(([, relation]) => relation.contains === true)) {
        report(doc, at + pointer('shows', i), 'invalid_reach', `${shown} starts at a record that neither holds nor belongs to another, so ${name} never reaches it.`)
      }
    })
  }

  for (const [name, link] of entries(doc.data.relationships)) {
    const at = pointer('relationships', name)
    const qualified = doc.name + '.' + name
    const id = catalog.declare(doc, at, 'relationship', qualified)
    for (const field of ['object', 'target']) {
      const type = String(link[field])
      if (!includes(type)) report(doc, at + '/' + field, 'invalid_binding', `${type} is outside ${doc.name}.`)
      else catalog.refer(doc, at + '/' + field, id, field === 'object' ? 'source' : 'targets', 'object:' + type)
    }
    fields.declare(doc, at, link.object + '.' + name, id, [String(link.target)])
    if (typeof link.inverse === 'string') {
      fields.inverse(doc, at + '/inverse', id, String(link.object), link.inverse, [String(link.target)])
    }
    for (const [field] of entries(link.properties)) {
      catalog.declare(doc, at + pointer('properties', field), 'property', qualified + '.' + field, id)
    }
  }

  return { blueprints, fields }
}
