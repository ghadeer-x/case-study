/** Compile and check the distribution manifest in memory. Writes no release or app data. @module */
import { bundledRelease } from '@a27/suites/bundled'

try {
  const { suite: { definitions, catalogs, graph }, manifest } = bundledRelease()
  console.log(`Compiled ${definitions.length} definitions and ${catalogs.length} catalogs in memory.`)
  console.log(`Resolved ${graph.nodes.length} nodes and ${graph.edges.length} edges.`)
  console.log(`Verified ${Object.keys(manifest.ids).length} identities and ${Object.keys(manifest.installations).length} installations.`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
