/** Compile real Core, Knowledge and Private Credit sources through the public entry point. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import { sources } from '#sources'
import { compileSuite } from '@a27/suites'

test('the full Suite produces one immutable Format 1 graph independent of input order', () => {
  // Given all three Suites with Core declarations and paired catalogs
  const files = sources()
  // When a maintainer compiles them in either order
  const forward = compileSuite(files)
  const reverse = compileSuite(files.reverse())
  if (!forward.ok || !reverse.ok) throw Error('Fixture failure ' + JSON.stringify(forward.ok ? reverse : forward).slice(0, 900))
  // Then real bindings and business grants resolve without tenant assignments
  const { definitions, catalogs, graph } = forward.value
  const contact = definitions.find(d => d.name === 'contacts')
  const app = definitions.find(d => d.name === 'my_contacts')
  if (!contact || !app) throw Error('Fixture failure missing definition')
  const nodes = new Set(graph.nodes.map(node => node.id))
  Approval.verify(import.meta.url, 'catalog', {
    definitions: definitions.length,
    currentFormat: definitions.every(d => d.format === 1 && d.data.format === 1),
    catalogs: catalogs.length,
    targets: graph.edges.filter(edge => edge.from === 'relationship:contacts.contact.party' &&
      edge.kind === 'binds').map(edge => edge.to),
    reviewer: graph.edges.find(edge => edge.from === 'role:facilities.reviewer' && edge.kind === 'grants' &&
      edge.to === 'action:facilities.review_item.resolve_review')?.to,
    allEndpointsResolved: graph.edges.every(edge => nodes.has(edge.from) && nodes.has(edge.to)),
    stable: JSON.stringify(forward.value) === JSON.stringify(reverse.value),
    frozen: [forward.value, definitions, contact.data.objects, graph.nodes, graph.edges[0], catalogs[0].messages].every(Object.isFrozen),
    tenantAssignments: 'assignments' in app.data,
    workflowInSuite: graph.nodes.some(node => node.id.startsWith('workflow:')),
    inventedVersion: 'version' in app,
  })
})

test('the compiler refuses an unresolved permission', () => {
  // Given a misspelled permission
  const files = sources().map(file => {
    if (file.path.endsWith('/facilities.yaml')) return { ...file, text: file.text.replace('reopen_review, mark_ready', 'reopen_review, mark_redy') }
    return file
  })
  // When an author requests compilation
  const result = compileSuite(files)
  // Then the affected role is identified and no partial artifact is returned
  Approval.verify(import.meta.url, 'failure', {
    artifact: 'value' in result,
    errors: result.ok ? [] : result.errors.map(({code, pointer}) => ({code, pointer})),
  })
})

test('a role can grant a declared use of a document without adding an Action', () => {
  // Given the Library role that grants local indexing
  function check(update: (text: string) => string, path = 'knowledge/blueprints/source_material.yaml') {
    const result = compileSuite(sources().map(file => file.path === path ? { path, text: update(file.text) } : file))
    if (!result.ok) return [...new Set(result.errors.map(issue => issue.code))]
    return result.value.graph.edges.filter(edge => edge.from === 'role:source_material.indexer' &&
      edge.kind === 'grants').map(edge => edge.to)
  }
  // When an author edits a permission or reuses a write permission as a read
  // Then no unknown or ambiguous grant can be published
  Approval.verify(import.meta.url, 'read_permissions', {
    declared: check(text => text),
    unknown: check(text => text.replace('permissions: [read, quote, discover, index]', 'permissions: [read, quote, discover, indx]')),
    collision: check(text => text.replace('read_permissions: [quote, discover, index]', 'read_permissions: [quote, discover, index, edit_metadata]')),
    reserved: check(text => text.replace('read_permissions: [quote, discover, index]', 'read_permissions: [quote, discover, index, read]')),
    write: check(text => text.replace('write_permissions: [source_material.edit_metadata, directory.read]',
      'write_permissions: [source_material.index, directory.read]'), 'knowledge/modules/knowledge.yaml'),
  })
})
