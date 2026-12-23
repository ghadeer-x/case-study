/** Credit decisions run anywhere: the lower layers import neither the layers above them nor a host. @module */
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Approval } from '#tests/harness/approval'

const src = fileURLToPath(new URL('../../../src/', import.meta.url))
// The generated Suite objects are frozen data, so a decision may name the Action it guards without reaching a host.
const pure = ['@a27/core/primitives', '@a27/ontology-sdk/rules', '@a27/ontology-sdk/values', '@a27/ontology-sdk/suite']
const allowed: Readonly<Record<string, readonly string[]>> = {
  domain: ['#domain/', ...pure],
  // A policy decides on plain facts, so it runs on a server without the application around it.
  policies: ['#domain/', '#policies/', ...pure],
  application: ['#domain/', '#policies/', '#application/', '@a27/ontology-sdk', '@a27/business-rules'],
  // Storage and external-contract adapters may depend on SDK contracts, never the app or browser.
  adapters: ['#domain/', '#policies/', '#application/', '#adapters/', '@a27/ontology-sdk'],
  // Reading may ask the contract what contradicts it. It never decides that itself.
  extraction: ['#extraction/', '#domain/contract', '@a27/document-extraction', '@a27/ontology-sdk'],
}

function refused(file: string, source: string) {
  const layer = file.split('/')[0]
  return [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(match => match[1])
    .filter(name => !allowed[layer].some(prefix => name.startsWith(prefix))).map(name => `${file} imports ${name}`)
}

test('each layer imports only the layers beneath it, and none reaches the app, the browser or a store', () => {
  // Given every source file inside a layer
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.ts') && file.includes('/')).sort()
  // When checking its imports, beside examples that must be refused
  Approval.verify(import.meta.url, 'imports', {
    sources: files.flatMap(file => refused(file, readFileSync(src + file, 'utf8'))),
    examples: [
      ...refused('domain/limit.ts', "import { creditBindings } from '#application/aggregates/credit_bindings'"),
      ...refused('policies/limit.ts', "import type { Objects } from '@a27/ontology-sdk/objects'"),
      ...refused('application/read.ts', "import D from 'dexie'"),
      ...refused('extraction/read.ts', "import { x } from '#application/queries/ledgers'"),
    ],
  })
})
