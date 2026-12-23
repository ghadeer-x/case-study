/** Compile definitions and read the current metadata before inspecting or updating it. @module */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { SuiteRelease } from '@a27/ontology-sdk/release'
import type { BundledManifest } from '@a27/suites/manifest'
import { compileSuite } from '@a27/suites'
import { generateObjects } from '#application/generate_objects'
import { sources } from '#sources'

export const manifestPath = fileURLToPath(new URL('../releases/bundled.json', import.meta.url))
/** The SDK's types for the bundled objects, written with the release metadata. */
export const objectsPath = fileURLToPath(new URL('../../ontology_sdk/generated/suite_objects.ts', import.meta.url))

/** Code compiled against older types would keep using a renamed field. */
export function objectTypes(release: Pick<SuiteRelease, 'suite'>, targetPath = objectsPath) {
  const text = generateObjects(release.suite)
  return { text, current: existsSync(targetPath) && readFileSync(targetPath, 'utf8') === text }
}

export type Bundle = Readonly<{ suite: SuiteRelease['suite'], manifest: BundledManifest }>

export function readBundle(watch?: (path: string) => void): Bundle {
  const files = sources()
  watch?.(manifestPath)
  for (const file of files) watch?.(file.file)
  const result = compileSuite(files.map(({ path, text }) => ({ path, text })))
  if (!result.ok) {
    throw new Error(result.errors.map(e => `${e.path}:${e.line}:${e.column} [${e.code}] ${e.message}`).join('\n'))
  }
  return { suite: result.value, manifest: JSON.parse(readFileSync(manifestPath, 'utf8')) }
}
