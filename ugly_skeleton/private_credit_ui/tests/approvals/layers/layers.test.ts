/** The Private Credit UI builds only on shared packages: it imports no app code, no store and no other Suite. @module */
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { posix } from 'node:path'
import { Approval } from '#tests/harness/approval'

const src = fileURLToPath(new URL('../../../src/', import.meta.url))
// The shared packages a Suite UI may use, and its own rule package. Naseej only through its public groups.
const allowed = /^(?:svelte|@a27\/core\/primitives|@a27\/ontology-sdk(?:\/(?:objects|values|rules))?|@a27\/workbench-sdk|@a27\/private-credit|@a27\/naseej\/foundation\/[\w-]+\/index(?:\.js)?)$/
// A story may also use Storybook and the Naseej story helpers.
const storyOnly = /^(?:storybook\/test|@storybook\/svelte-vite|@a27\/naseej\/storybook\/[\w-]+)$/

function refused(file: string, source: string) {
  const story = /\.stories\.svelte$/.test(file)
  const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(match => match[1])
  return imports.filter(name => {
    // A relative import stays inside the package's own sources.
    if (name.startsWith('./') || name.startsWith('../')) return posix.normalize(posix.join(posix.dirname(file), name)).startsWith('../')
    return !allowed.test(name) && !(story && storyOnly.test(name))
  }).map(name => `${file} imports ${name}`)
}

test('the Private Credit UI imports only its own files and the shared packages', () => {
  // Given every source file of the package, except the messages Paraglide compiles
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.(?:ts|svelte)$/.test(file) && !file.startsWith('paraglide/')).sort()
  // When checking its imports, beside examples that must be refused
  Approval.verify(import.meta.url, 'imports', {
    sources: files.flatMap(file => refused(file, readFileSync(src + file, 'utf8'))),
    examples: [
      ...refused('presentation/servicing/servicing_actions.svelte', "import { m } from '$a27/paraglide/messages.js'"),
      ...refused('adapters/knowledge/discovery.ts', "import type { Model } from '$a27/foundation/ports/records'"),
      ...refused('composition/manifest.ts', "import Dexie from 'dexie'"),
      ...refused('presentation/credit_report/credit_report.svelte', "import { Select } from '@a27/naseej/foundation/select/base/select.svelte'"),
      ...refused('application/queries/narratives.ts', "import { bindings } from '../../../../suites/definitions/core'"),
      ...refused('presentation/servicing/servicing_actions.svelte', "import { choose } from '@a27/naseej/storybook/select'"),
    ],
  })
})
