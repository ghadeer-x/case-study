/** The SDK's object types follow the definitions, so code that uses an old name or type cannot compile. @module */
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compileSuite } from '@a27/suites'
import { objectsPath } from '#read_bundle'
import { sources } from '#sources'
import { generateObjects } from '#application/generate_objects'
import { Approval } from '#tests/harness/index'

/** Rename the wording with the declaration, as an author has to. */
function generate(file?: string, before = '', after = '', from = before, to = after) {
  const files = sources()
  if (file && !files.some(item => item.path.endsWith('/' + file) && item.text.includes(before))) {
    throw Error('Fixture failure ' + file + ' missing ' + before)
  }
  const result = compileSuite(files.map(item => file && item.path.endsWith('/' + file)
    ? { ...item, text: item.text.replaceAll(before, after) }
    : file && item.path.endsWith('.json') ? { ...item, text: item.text.replaceAll('.' + from, '.' + to) } : item))
  if (!result.ok) return result.errors.map(issue => issue.code + ' ' + issue.pointer).join('\n')
  try { return generateObjects(result.value) } catch (error) { return (error as Error).message }
}

const shape = (text: string, name: string) => {
  const start = text.indexOf(`  '${name}': {`)
  return start < 0 ? [text] : text.slice(start, text.indexOf('\n  }', start) + 4).split('\n')
}

test('the committed types match the definitions and change with every name, type and choice', () => {
  // Given the types the app compiles against
  const committed = readFileSync(objectsPath, 'utf8')
  // When an author renames a field, changes a type or gives one name two meanings
  const renamed = generate('classification.yaml', 'name_en', 'name_english')
  const retyped = generate('source_material.yaml', 'page_count: {type: integer', 'page_count: {type: text')
  const twoMeanings = generate('credit_operations.yaml', 'contract_facility:\n    object: financing_servicing.financing_contract',
    'title:\n    object: financing_servicing.financing_contract', 'credit_operations.relationships.contract_facility', 'credit_operations.relationships.title')
  // Then only the affected object changes, and an ambiguous name produces no types at all
  Approval.verify(import.meta.url, 'types', { current: generate() === committed,
    concept: shape(committed, 'classification.concept'), renamed: shape(renamed, 'classification.scheme'),
    retyped: shape(retyped, 'source_material.material').filter(line => line.includes(' page_count:')),
    twoMeanings: twoMeanings.split('\n').slice(0, 3) })
})
