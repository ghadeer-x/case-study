/** Authoring decisions that depend on the declared business meaning of a field or action. @module */
import { test } from 'node:test'
import { compileSuite } from '@a27/suites'
import { sources } from '#sources'
import { Approval } from '#tests/harness/index'

function edit(filename: string, before: string, after: string) {
  const files = sources()
  const file = files.find(file => file.path.endsWith('/' + filename + '.yaml'))
  if (!file?.text.includes(before)) throw Error('Fixture failure missing ' + before + ' in ' + filename)
  return files.map(item => item === file ? { ...file, text: file.text.replace(before, after) } : item)
}

function diagnostics(files: ReturnType<typeof edit>) {
  const result = compileSuite(files)
  return result.ok ? [] : result.errors.map(({ code, pointer }) => code + ' ' + pointer)
}

test('a default is a typed literal', () => {
  // Given a real Suite declaration
  const cases = [
    edit('contacts', 'default: false', 'default: "false"'),
  ]
  // When each edited Suite is compiled
  const results = cases.map(diagnostics)
  // Then the diagnostic path identifies the offending value
  Approval.verify(import.meta.url, 'literals', results)
})

test('date defaults and whole integers keep their declared domains, and a bound belongs to code', () => {
  // Given optional fields with a date and a whole page count
  const date = (value: string) => edit('source_material', 'occurred_on: {type: date,',
    'occurred_on: {type: date, default: ' + value + ',')
  const pages = (value: number) => edit('source_material', 'page_count: {type: integer,',
    'page_count: {type: integer, default: ' + value + ',')
  // When an author supplies leap dates, whole and fractional counts, or writes a lowest value into the Suite
  const results = [date('2024-02-29'), date('2025-02-29'), pages(1), pages(1.5),
    edit('source_material', 'page_count: {type: integer,', 'page_count: {type: integer, min: 1,')].map(diagnostics)
  // Then actual dates and whole counts are required, and the lowest page count stays in the Knowledge rules
  Approval.verify(import.meta.url, 'bounds', results)
})

test('only free text can be labelled as personal data, with a category the scrubber knows', () => {
  // Given contact fields of several types
  const label = (before: string, after: string) => diagnostics(edit('contacts', before, after))
  // When an author labels a flag, a choice or an unknown category, and a free-text note
  const results = {
    flag: label('favorite: {type: boolean, default: false}', 'favorite: {type: boolean, default: false, pii: person}'),
    choice: label('      kind:\n        type: choice', '      kind:\n        pii: sensitive_field\n        type: choice'),
    unknown: label('pii: sensitive_field}', 'pii: address}'),
    note: label('note: {type: text, optional: true, pii: sensitive_field}', 'note: {type: text, optional: true, pii: person}'),
  }
  // Then only the note compiles, and each refusal names the label
  Approval.verify(import.meta.url, 'pii', results)
})
