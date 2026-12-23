/** Core runs anywhere: it imports no app, no domain package, no store and no browser, and its Command stays types only. @module */
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Approval } from '#tests/harness/approval'

const src = fileURLToPath(new URL('../../../src/', import.meta.url))
// Relative imports stay inside core. Only the adapters reach a package: PII scrubbing for the log filter, UUIDv7 for ids.
const packages: Readonly<Record<string, readonly string[]>> = { adapters: ['@a27/pii', 'uuidv7'] }

function refused(file: string, source: string) {
  const folder = file.split('/')[0]
  const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(match => match[1])
  return [
    ...imports.filter(name => !name.startsWith('./') && !name.startsWith('../') && !(packages[folder] ?? []).includes(name))
      .map(name => `${file} imports ${name}`),
    // The types-only SDK uses the Command, so the Command brings no code with it.
    ...(folder === 'command' && /^\s*(?:export\s+)?(?:const|let|function|class)\b/m.test(source) ? [`${file} holds code`] : []),
  ]
}

test('core imports only itself and the two packages its adapters need, and its Command holds no code', () => {
  // Given every source file in core
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.ts')).sort()
  // When checking its imports, beside examples that must be refused
  Approval.verify(import.meta.url, 'imports', {
    sources: files.flatMap(file => refused(file, readFileSync(src + file, 'utf8'))),
    examples: [
      ...refused('operations/operation_runner.ts', 'import type { Transaction } from "dexie"'),
      ...refused('primitives/clock.ts', "import { m } from '$a27/paraglide/messages.js'"),
      ...refused('command_registry/command.ts', "import type { Model } from '@a27/ontology-sdk'"),
      ...refused('ports/logger.ts', "import { scrubText } from '@a27/pii'"),
      ...refused('command/command.ts', 'export const run = () => undefined'),
    ],
  })
})
