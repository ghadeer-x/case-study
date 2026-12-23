/** Source diagnostics refer to the submitted file and its original location. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import { parseSuite } from '@a27/suites/parse'

test('a repeated key rejects the whole input and locates the second declaration', () => {
  // Given a shared file with two format declarations
  const path = 'core/shared.yaml'
  // When the author parses both declarations
  const result = parseSuite([{ path, text: 'format: 1\nformat: 1\n' }])
  // Then no document is returned and the author can correct the duplicate
  Approval.verify(import.meta.url, 'duplicate', result.ok ? 'accepted' :
    result.errors.map(({ code, path, line, column }) => ({ code, path, line, column })))
})

test('the compiler can distinguish literal YAML keys and preserve quoted decimal values', () => {
  // Given a format 1 document with literal keys
  const file = { path: 'definitions/core/modules/example.yaml', text: 'format: 1\nmodule: example\non: yes\namount: "310.00"\n' }
  // When parsed as YAML 1.2
  const result = parseSuite([file])
  // Then the path resolves under definitions and no business value changes type
  if (!result.ok) throw Error('Fixture failure ' + JSON.stringify(result.errors))
  const doc = result.value[0]
  Approval.verify(import.meta.url, 'literals', { path: doc.path, on: doc.data.on, amount: doc.data.amount })
})

test('the authoring boundary limits ambiguous, oversized and unrelated inputs', () => {
  // Given paths relative to the definitions folder
  const path = 'core/shared.yaml'
  const file = { path, text: 'format: 1' }
  // When a caller submits a batch outside one input constraint
  const cases = {
    traversal: [{ ...file, path: '../core/shared.yaml' }],
    script: [{ ...file, path: 'private_credit/ledger.py' }],
    duplicate: [file, { ...file, path: 'definitions/' + path }],
    alias: [{ path, text: 'one: &ref 2\ntwo: *ref' }],
    multi: [{ path, text: 'format: 1\n---\nformat: 1' }],
    tooLarge: [{ path, text: 'x'.repeat(1_048_577) }],
    tooDeep: [{ path, text: 'field: ' + '['.repeat(65) + ']'.repeat(65) }],
    malformed: [{ path, text: 'format: [1' }],
    duplicateMessage: [{ path: 'core/messages/en.json', text: '{"title":"A","title":"B"}' }],
  }
  // Then every rejected batch returns an actionable error
  Approval.verify(import.meta.url, 'boundaries', Object.fromEntries(Object.entries(cases).map(([name, inputs]) => {
    const result = parseSuite(inputs)
    return [name, result.ok ? 'accepted' : result.errors[0].code]
  })))
})
