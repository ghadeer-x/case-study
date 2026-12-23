/**
 * Check durable release metadata against compiled declarations before packaging or activation.
 * Graph lookup names locate explicit IDs. They never generate or replace an identity.
 * @module
 */
import type { SuiteRelease } from '@a27/ontology-sdk/release'
import { entries, mapping } from '#domain/model'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
type Issue = Readonly<{ code: string, path: string }>

function declarationKeys(suite: SuiteRelease['suite']) {
  const members = new Set(suite.graph.nodes.map(node => node.id))
  for (const { name, data } of suite.definitions) {
    for (const [type, object] of entries(data.objects)) {
      for (const [property, field] of entries(object.properties)) {
        for (const choice of Object.keys(mapping(field.choices))) {
          members.add('choice:' + [name, type, property, choice].join('.'))
        }
      }
    }
  }
  return members
}

export function inspectManifest({ suite, manifest }: SuiteRelease): Issue | undefined {
  const ids = new Set<string>()
  const names = new Set<string>()
  const members = declarationKeys(suite)
  if (!suite.definitions.length) return { code: 'empty_release', path: '' }
  if (!manifest?.ids || !manifest.versions || !manifest.installations) return { code: 'invalid_manifest', path: '' }
  for (const [key, id] of [...Object.entries(manifest.ids), ...Object.entries(manifest.installations)]) {
    if (typeof id !== 'string' || !uuid.test(id)) return { code: 'invalid_identity', path: key }
    if (ids.has(id.toLowerCase())) return { code: 'duplicate_identity', path: key }
    ids.add(id.toLowerCase())
  }

  for (const { kind, name, path, data, format } of suite.definitions) {
    if (format !== 1 || data.format !== 1) return { code: 'unsupported_format', path }
    const key = kind + ':' + name
    if (names.has(name)) return { code: 'duplicate_name', path }
    names.add(name)
    const published = manifest.versions[key]
    if (!Number.isSafeInteger(published) || published < 1) return { code: 'missing_version', path }
    if (Object.hasOwn(data, 'version') || Object.hasOwn(data, 'ids')) return { code: 'version_mismatch', path }
    if (!members.has(key)) return { code: 'missing_definition', path }
    if (kind === 'application') {
      if (!manifest.installations[key]) return { code: 'missing_installation', path }
    }
  }
  for (const key of members) {
    if (!manifest.ids[key]) return { code: 'missing_identity', path: key }
  }
  for (const key of Object.keys(manifest.ids)) {
    if (!members.has(key)) return { code: 'unused_identity', path: key }
  }
  for (const key of Object.keys(manifest.versions)) {
    if (!suite.definitions.some(d => d.kind + ':' + d.name === key)) return { code: 'unused_version', path: key }
  }
  for (const key of Object.keys(manifest.installations)) {
    if (!key.startsWith('application:') || !members.has(key)) return { code: 'unused_installation', path: key }
  }
  for (const catalog of suite.catalogs) {
    for (const label of Object.keys(catalog.messages)) {
      if (label === catalog.suite && suite.definitions.some(d => d.path.startsWith(catalog.suite + '/'))) continue
      const [owner, name] = label.split('.')
      if (owner !== catalog.suite || !suite.definitions.some(d => d.path.startsWith(owner + '/') && d.name === name)) {
        return { code: 'unknown_message_owner', path: label }
      }
    }
  }
}

type Changes = {
  rename?: readonly (readonly [string, string])[]
}

/** The release metadata the build keeps: the manifest, and the shape of each definition when its version was set. */
export type BundledManifest = SuiteRelease['manifest'] & Readonly<{ fingerprints: Readonly<Record<string, string>> }>
type Update = { ok: true, value: BundledManifest } | { ok: false, error: Issue }

/**
 * A short, stable digest of a definition's structure. Wording lives in the catalogs and never changes it.
 * It detects a change. It is not a security measure.
 */
export function fingerprint(data: unknown): string {
  let hash = 0xcbf29ce484222325n
  for (const unit of JSON.stringify(data)) {
    hash ^= BigInt(unit.codePointAt(0)!)
    hash = (hash * 0x100000001b3n) & 0xffffffffffffffffn
  }
  return hash.toString(16).padStart(16, '0')
}

/** The first definition whose structure changed after its version was set. The build refuses to package it. */
export function staleDefinition(suite: SuiteRelease['suite'], fingerprints: BundledManifest['fingerprints']) {
  return suite.definitions.map(d => d.kind + ':' + d.name)
    .find((key, index) => fingerprints[key] !== fingerprint(suite.definitions[index].data))
}

/**
 * Prepare a release from compiled names. Only the CLI supplies fresh UUIDs and writes the result.
 * A missing declaration requires an explicit rename, even if another declaration looks similar.
 * A definition whose structure changed gets its next version. A wording change keeps it.
 */
export function syncManifest({ suite, manifest }: Readonly<{ suite: SuiteRelease['suite'], manifest: BundledManifest }>,
  changes: Changes, allocate: () => string): Update {
  const refuse = (code: string, path: string): Update => ({ ok: false, error: { code, path } })
  if (!manifest?.ids || !manifest.versions || !manifest.installations) return refuse('invalid_manifest', '')
  const members = declarationKeys(suite)
  const renames = new Map<string, string>()
  const previous = new Set(Object.keys(manifest.ids))
  for (const key of [...Object.keys(manifest.versions), ...Object.keys(manifest.installations)]) {
    if (!previous.has(key)) return refuse('missing_identity', key)
  }
  for (const [from, to] of changes.rename ?? []) {
    if (!previous.has(from) || members.has(from) || !members.has(to) || previous.has(to) ||
        from.split(':')[0] !== to.split(':')[0] || renames.has(from)) return refuse('invalid_rename', from)
    renames.set(from, to)
  }
  // A renamed owner takes its unchanged members with it. Other moves must be named explicitly.
  for (const [from, to] of changes.rename ?? []) {
    const [kind, owner] = from.split(':')
    if (!['blueprint', 'module', 'application', 'object', 'property'].includes(kind)) continue
    for (const key of previous) {
      if (renames.has(key) || !key.split(':')[1]?.startsWith(owner + '.')) continue
      const moved = key.replace(':' + owner + '.', ':' + to.split(':')[1] + '.')
      if (!members.has(moved)) continue
      if (previous.has(moved) || members.has(key)) return refuse('invalid_rename', moved)
      renames.set(key, moved)
    }
  }
  const reverse = new Map([...renames].map(([from, to]) => [to, from]))
  if (reverse.size !== renames.size) return refuse('invalid_rename', '')
  for (const key of previous) {
    if (!members.has(key) && !renames.has(key)) return refuse('unused_identity', key)
  }
  const definitions = new Set(suite.definitions.map(d => d.kind + ':' + d.name))
  const applications = new Set([...definitions].filter(key => key.startsWith('application:')))
  for (const key of Object.keys(manifest.versions)) {
    if (!definitions.has(renames.get(key) ?? key)) return refuse('unused_version', key)
  }
  for (const key of Object.keys(manifest.installations)) {
    if (!applications.has(renames.get(key) ?? key)) return refuse('unused_installation', key)
  }
  const shapes = new Map(suite.definitions.map(d => [d.kind + ':' + d.name, fingerprint(d.data)]))
  const versions: Record<string, number> = {}
  const fingerprints: Record<string, string> = {}
  const installations: Record<string, string> = {}
  const ids: Record<string, string> = {}
  for (const key of [...definitions].sort()) {
    const old = reverse.get(key) ?? key
    const version = manifest.versions[old]
    if (previous.has(old) && (!Number.isSafeInteger(version) || version < 1)) return refuse('missing_version', old)
    if (previous.has(old) && !manifest.fingerprints?.[old]) return refuse('missing_fingerprint', old)
    fingerprints[key] = shapes.get(key)!
    versions[key] = previous.has(old) ? version + Number(manifest.fingerprints[old] !== fingerprints[key]) : 1
    if (applications.has(key)) {
      if (previous.has(old) && !manifest.installations[old]) return refuse('missing_installation', old)
      installations[key] = previous.has(old) ? manifest.installations[old] : allocate()
    }
  }
  for (const key of [...members].sort()) {
    const old = reverse.get(key) ?? key
    ids[key] = previous.has(old) ? manifest.ids[old] : allocate()
  }
  const value = { versions, installations, ids, fingerprints }
  const error = inspectManifest({ suite, manifest: value })
  return error ? { ok: false, error } : { ok: true, value }
}
