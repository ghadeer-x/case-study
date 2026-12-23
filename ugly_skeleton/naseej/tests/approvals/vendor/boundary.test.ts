/** Verify Naseej foundation modules never bypass src/vendor/* to import wrapped external UI libraries directly. @module */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const foundationDir = fileURLToPath(new URL('../../../src/foundation/', import.meta.url))
const CONTAINED_VENDORS = [
  'bits-ui',
  'svelte-sonner',
  'layerchart',
  '@tanstack/svelte-table',
  'papaparse',
  '@dagrejs/dagre',
  'd3-force',
]

test('Naseej foundation components import wrapped external libraries exclusively through src/vendor/*', () => {
  const files = readdirSync(foundationDir, { recursive: true, encoding: 'utf8' })
    .filter(file => (file.endsWith('.ts') || file.endsWith('.svelte')) && !file.endsWith('.stories.svelte'))
    .sort()

  const violations: string[] = []
  for (const file of files) {
    const source = readFileSync(foundationDir + file, 'utf8')
    const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(m => m[1])
    for (const target of imports) {
      if (CONTAINED_VENDORS.some(pkg => target === pkg || target.startsWith(pkg + '/'))) {
        violations.push(`${file} directly imports ${target}`)
      }
    }
  }

  assert.deepEqual(violations, [])
})
