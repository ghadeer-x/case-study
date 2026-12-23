import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const srcRoot = fileURLToPath(new URL('../../../src/', import.meta.url))

function tsFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...tsFiles(full))
    else if (entry.name.endsWith('.ts')) out.push(full)
  }
  return out
}

test('@a27/credit-funds domain stays pure and has zero @a27/private-credit imports', () => {
  for (const file of tsFiles(join(srcRoot, 'domain'))) {
    const text = readFileSync(file, 'utf8')
    assert.equal(text.includes('#application/'), false, `${file} imports application layer`)
    assert.equal(text.includes('#adapters/'), false, `${file} imports adapters layer`)
    assert.equal(text.includes('@a27/private-credit'), false, `${file} imports @a27/private-credit`)
  }
  for (const file of tsFiles(srcRoot)) {
    const text = readFileSync(file, 'utf8')
    assert.equal(text.includes('@a27/private-credit'), false, `${file} must not depend on @a27/private-credit`)
  }
})
