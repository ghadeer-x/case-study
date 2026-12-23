/** The installed Suite as the bundled release describes it, with a chosen set of permitted blueprints. @module */
import { bundledRelease } from '@a27/suites/bundled'
import { blueprintMembers } from '@a27/ontology-sdk/release'
import type { InstalledBlueprints } from '@a27/document-extraction'

const release = bundledRelease()

export const blueprintId = (name: string) => release.manifest.ids['blueprint:' + name]

/** A blueprint is permitted by name, or by raw ID for one that is not installed. */
export function installed(permitted: readonly string[]): InstalledBlueprints {
  const allowed = new Set(permitted.map(name => blueprintId(name) ?? name))
  return { blueprint: id => blueprintMembers(release, id), mayPropose: id => allowed.has(id) }
}
