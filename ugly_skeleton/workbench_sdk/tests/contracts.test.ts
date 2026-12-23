/** Verify @a27/workbench-sdk stays strictly types-only with zero app or browser/storage dependencies. @module */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const srcDir = fileURLToPath(new URL('../src/', import.meta.url))

test('@a27/workbench-sdk holds only type contracts and imports only @a27/ontology-sdk or #sdk/*', () => {
  const files = readdirSync(srcDir, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.ts'))
    .sort()
  assert.ok(files.length > 0)

  const violations: string[] = []
  for (const file of files) {
    const source = readFileSync(srcDir + file, 'utf8')
    if (/^\s*(?:export\s+)?(?:const|let|function|class)\b/m.test(source)) {
      violations.push(`${file} contains runtime code`)
    }
    const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(m => m[1])
    for (const target of imports) {
      if (!target.startsWith('#sdk/') && !target.startsWith('@a27/ontology-sdk')) {
        violations.push(`${file} imports disallowed target ${target}`)
      }
      if (target === '@a27/ontology-sdk/suite' || target === '@a27/ontology-sdk/rules') {
        violations.push(`${file} imports concrete suite schema ${target}`)
      }
    }
    if (/\b(?:SuiteObjects|ObjectName)\b/.test(source)) {
      violations.push(`${file} references concrete SuiteObjects or ObjectName`)
    }
  }
  assert.deepEqual(violations, [])
})
