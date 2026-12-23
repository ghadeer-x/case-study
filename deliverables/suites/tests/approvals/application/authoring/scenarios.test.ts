/** A Suite declares what exists. How an application lays it out belongs to the owning area's code. @module */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateSuite } from '@a27/suites/validate'
import { sources } from '#sources'

test('a Suite cannot declare a screen, a view or a status list', () => {
  // Given otherwise valid Suite sources
  for (const [fileName, before, after] of [
    ['financing_servicing', 'roles:', 'views:\n  contracts: {layout: table, object: financing_contract}\nroles:'],
    ['servicing_desk', 'sources:', 'blocks:\n  - {key: funding_requests, view: financing_servicing.contracts}\nsources:'],
    ['credit_operations', 'profiles:', 'statuses: {}\nprofiles:'],
  ]) {
    const files = sources().map(file => file.path.endsWith('/' + fileName + '.yaml')
      ? { ...file, text: file.text.replace(before, after) }
      : file)
    // When an author adds one
    const result = validateSuite(files)
    // Then the source is refused, because the area lays out its applications in code
    assert.ok(!result.ok && result.errors.some(issue => issue.code === 'invalid_schema'), after)
  }
})
