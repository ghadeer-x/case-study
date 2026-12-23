/** Verify @a27/testing approval wrapper: matching baseline, mismatch .received.txt, and duplicate key rejection. @module */
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { Approval } from '../src/index.ts'
import { PARTIAL_RUN_VARIABLE } from '../src/partial_run.ts'

test('Approval.verify matches approved JSON, writes .received.txt on mismatch, and rejects duplicate keys', t => {
  const dir = mkdtempSync(join(tmpdir(), 'a27-testing-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))

  const fakeTestFile = join(dir, 'sample.test.ts')
  const approvedDir = join(dir, 'approved')
  mkdirSync(approvedDir, { recursive: true })
  writeFileSync(join(approvedDir, 'sample.ok.approved.txt'), '{\n  "status": "ok"\n}\n', 'utf8')
  writeFileSync(join(approvedDir, 'sample.mismatch.approved.txt'), '{\n  "status": "expected"\n}\n', 'utf8')

  const testUrl = pathToFileURL(fakeTestFile).href

  // Matching baseline passes
  Approval.verify(testUrl, 'ok', { status: 'ok' })

  // Duplicate key in the same test file throws immediately
  assert.throws(() => Approval.verify(testUrl, 'ok', { status: 'ok' }), /Two scenarios in sample\.test\.ts use the key "ok"/)

  // Mismatching outcome throws and writes .received.txt beside the baseline
  assert.throws(() => Approval.verify(testUrl, 'mismatch', { status: 'actual' }))
  const receivedFile = join(approvedDir, 'sample.mismatch.received.txt')
  assert.equal(existsSync(receivedFile), true)
  assert.equal(readFileSync(receivedFile, 'utf8'), '{\n  "status": "actual"\n}\n')
  assert.equal(PARTIAL_RUN_VARIABLE, 'APPROVALS_PARTIAL_RUN')
})
