/**
 * Produce the bundled release for the app build and CLI. The browser receives data only.
 * Read the manifest afresh on each build so an edit cannot reuse a cached JSON module.
 * @module
 */
import type { SuiteRelease } from '@a27/ontology-sdk/release'
import { inspectManifest, staleDefinition } from '@a27/suites/manifest'
import { objectTypes, readBundle, type Bundle } from '#read_bundle'

/** The checked release with the fingerprints that set each version, for a tool or test that syncs an edited copy. */
export function bundledSource(watch?: (path: string) => void): Bundle {
  const bundle = readBundle(watch)
  const { suite, manifest: { fingerprints, ...manifest } } = bundle
  const release = { suite, manifest }
  const issue = inspectManifest(release)
  if (issue) throw new Error(`releases/bundled.json [${issue.code}] ${issue.path}`)
  // A changed definition with its old version would install as the old one, or be refused as a conflict.
  const stale = staleDefinition(suite, fingerprints)
  if (stale) throw new Error(`${stale} changed after its version was set. Run release:sync.`)
  if (!objectTypes(release).current) {
    throw new Error('ontology_sdk/generated/suite_objects.ts is out of date. Run release:sync.')
  }
  return bundle
}

/** The release the app installs. Fingerprints stay with the build. */
export function bundledRelease(watch?: (path: string) => void): SuiteRelease {
  const { suite, manifest: { fingerprints: _, ...manifest } } = bundledSource(watch)
  return { suite, manifest }
}
