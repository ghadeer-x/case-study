/** Reject ambiguous identities and incomplete translation pairs before resolving declarations. @module */
import { documentId, pointer, type Report, type SuiteDocument } from '#domain/model'

export function validateSourceSet(documents: readonly SuiteDocument[], report: Report): void {
  const names = new Map<string, string>()
  const catalogs = new Map<string, SuiteDocument>()
  for (const doc of documents) {
    if (doc.kind === 'messages') {
      catalogs.set(doc.name, doc)
      continue
    }
    const id = documentId(doc)
    const previous = names.get(id)
    if (previous) report(doc, pointer(doc.kind), 'duplicate_definition', id + ' also appears in ' + previous)
    names.set(id, doc.path)
  }
  if (!names.size && documents.length) report(documents[0], '', 'empty_suite', 'Expected at least one definition')
  for (const [name, doc] of catalogs) {
    const other = name.endsWith('.ar') ? 'en' : 'ar'
    const peer = catalogs.get(name.slice(0, -2) + other)
    if (!peer) {
      report(doc, '', 'missing_catalog', 'Expected a matching ' + other + ' catalog')
      continue
    }
    for (const key of Object.keys(doc.data)) {
      if (!Object.hasOwn(peer.data, key)) {
        report(doc, pointer(key), 'missing_translation', 'Missing ' + key + ' in ' + peer.path)
      }
    }
  }
}
