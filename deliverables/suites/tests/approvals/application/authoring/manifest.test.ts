/** Release maintenance always starts from an explicit source set and an existing identity map. @module */
import { test } from 'node:test'
import { sources } from '#sources'
import { compileSuite } from '@a27/suites'
import { bundledRelease } from '@a27/suites/bundled'
import { readBundle } from '#read_bundle'
import { inspectManifest, staleDefinition, syncManifest } from '@a27/suites/manifest'
import { Approval } from '#tests/harness/index'

function identities() {
  let count = 0
  return () => '00000000-0000-4000-8000-' + String(++count).padStart(12, '0')
}

test('a fresh release covers choices and installations and a replay needs no new identifiers', () => {
  // Given the complete compiled bundle and a fresh manifest
  const { suite } = bundledRelease()
  const fresh = syncManifest({ suite, manifest: { versions: {}, installations: {}, ids: {}, fingerprints: {} } }, {}, identities())
  if (!fresh.ok) throw Error(fresh.error.code)
  const manifest = fresh.value
  // When the exact same source is packaged again
  const next = syncManifest({ suite, manifest }, {}, () => {
    throw Error('Unexpected allocation')
  })
  // Then all identifiers and versions survive
  Approval.verify(import.meta.url, 'fresh', {
    valid: !inspectManifest({ suite, manifest }),
    choice: !!manifest.ids['choice:covenant_monitoring.covenant_test.outcome.exception'],
    installed: !!manifest.installations['application:my_work'],
    initialVersion: manifest.versions['application:my_work'],
    identical: next.ok && JSON.stringify(next.value) === JSON.stringify(manifest),
  })
})

test('only a declared rename may carry an identity to a replacement application', () => {
  // Given a Suite author renames My Work without changing its meaning
  const { manifest } = readBundle()
  const compiled = compileSuite(
    sources().map(({ path, text }) => ({
      path: path.replaceAll('my_work', 'my_agenda'),
      text: text.replaceAll('my_work', 'my_agenda'),
    })),
  )
  if (!compiled.ok) throw Error(compiled.errors[0].code)
  const input = { suite: compiled.value, manifest }
  const before = JSON.stringify(input)
  const from = 'application:my_work'
  const to = 'application:my_agenda'
  // When release automation receives the move, a collision, or no guidance
  const rename = [[from, to]] as const
  const ids = { ...manifest.ids }
  delete ids[from]
  const orphan = { ...manifest, ids }
  const versions = { ...manifest.versions }
  delete versions[from]
  const synced = syncManifest(input, { rename }, () => {
    throw Error('Unexpected allocation')
  })
  if (!synced.ok) throw Error(synced.error.code)
  const updated = synced.value
  const coding = (r: ReturnType<typeof syncManifest>) => (r.ok ? 'accepted' : r.error.code)
  // Then a rename transfers the original identity and installation. Implicit loss and collisions fail.
  Approval.verify(import.meta.url, 'rename', {
    id: updated.ids[to] === manifest.ids[from],
    installation: updated.installations[to] === manifest.installations[from],
    increment: updated.versions[to] - manifest.versions[from],
    originalRemoved: !(from in updated.versions || from in updated.ids || from in updated.installations),
    silent: coding(syncManifest(input, {}, identities())),
    collision: coding(syncManifest(input, { rename: [[from, 'application:my_calendar']] }, identities())),
    orphanVersion: coding(syncManifest({ ...input, manifest: orphan }, {}, identities())),
    orphanInstallation: coding(syncManifest({ ...input, manifest: { ...orphan, versions } }, {}, identities())),
    inputsUnchanged: JSON.stringify(input) === before,
  })
})

test('a changed definition gets its next version by itself, and a wording change keeps it', () => {
  // Given the bundled release and an author who edits sources without naming any version
  const { suite, manifest } = readBundle()
  const edited = (file: string, before: string, after: string) => {
    const compiled = compileSuite(sources().map(({ path, text }) =>
      ({ path, text: path.endsWith(file) ? text.replace(before, after) : text })))
    if (!compiled.ok) throw Error(compiled.errors[0].code)
    return compiled.value
  }
  const versionOf = (changed: typeof suite, key: string) => {
    const synced = syncManifest({ suite: changed, manifest }, {}, identities())
    if (!synced.ok) throw Error(synced.error.code)
    return synced.value.versions[key] - manifest.versions[key]
  }
  const structure = edited('contacts.yaml', 'nickname: {type: text, optional: true, pii: person}', 'nickname: {type: text, pii: person}')
  const wording = edited('core/messages/en.json', '"Contacts"', '"Contact book"')
  // When the release is synced after a change to a field, after a change to wording only, and after nothing
  // Then only the changed definition moves on, and the build refuses the change until it is synced
  Approval.verify(import.meta.url, 'versions', {
    field: { contacts: versionOf(structure, 'blueprint:contacts'), directory: versionOf(structure, 'blueprint:directory') },
    wording: versionOf(wording, 'blueprint:contacts'),
    nothing: versionOf(suite, 'blueprint:contacts'),
    unsynced: staleDefinition(structure, manifest.fingerprints) ?? null,
    synced: staleDefinition(suite, manifest.fingerprints) ?? null,
  })
})
