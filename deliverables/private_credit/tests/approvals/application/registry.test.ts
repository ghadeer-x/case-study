/** Register extraction contexts and decide, against the real bundled release, which ones a person can use. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/approval'
import { blueprintId, installed } from '#tests/approvals/application/installed'
import { ExtractionRegistry, defineContext, type ExtractionContext, defineExtractor, registerContexts } from '@a27/document-extraction'

const facilitiesId = blueprintId('facilities')

function facilities(change: Partial<ExtractionContext> = {}, targets?: readonly string[]) {
  return defineContext({
    key: 'facilities', blueprint: { id: facilitiesId, name: 'facilities' },
    saving: {},
    reading: { documents: [{ key: 'facility_agreement', label: { en: 'Facility agreement', ar: 'اتفاقية تسهيلات' }, recognize: () => 1 }],
    lexicon: {}, resolvers: [],
    extractors: [defineExtractor({
      key: 'facilities.covenant', version: 1, run: () => [],
      targets: targets ?? ['property:facilities.covenant.metric', 'property:facilities.covenant.operator',
        'property:facilities.covenant_limit.threshold', 'relationship:facilities.covenant_limit.covenant'],
    })] },
    ...change,
  })
}

test('a context is usable only when the person may create its records and the installed blueprint matches', () => {
  // Given the installed Facilities blueprint at its current version
  const cases: Record<string, [ExtractionContext, readonly string[]]> = {
    permitted: [facilities(), ['facilities']],
    notPermitted: [facilities(), ['financing_servicing']],
    renamedMember: [facilities({}, ['property:facilities.covenant.metrics']), ['facilities']],
    blueprintNotInstalled: [facilities({ blueprint: { id: 'not-installed', name: 'facilities' } }), ['facilities']],
    permittedButNotInstalled: [facilities({ blueprint: { id: 'not-installed', name: 'facilities' } }), ['not-installed']],
  }
  // When each is registered alone and checked against the installed Suite
  const outcome = Object.fromEntries(Object.entries(cases).map(([name, [context, permitted]]) => {
    const registry = new ExtractionRegistry()
    assert.ok(registry.register(context).ok)
    const [row] = registry.availability(installed(permitted))
    return [name, row.ok ? { ids: Object.fromEntries(row.bound.ids) } : row.error]
  }))
  // Then only a permitted, matching context binds every target and its object to permanent IDs
  Approval.verify(import.meta.url, 'availability', outcome)
})

test('registration refuses a second context with the same key and releases only its own entry', () => {
  // Given a registered context
  const registry = new ExtractionRegistry()
  const first = registry.register(facilities())
  assert.ok(first.ok)
  // When the same key registers again, then the first is released twice
  const second = registry.register(facilities())
  const beforeRelease = registry.usable(installed(['facilities'])).map(row => row.context.key)
  first.value()
  first.value()
  const afterRelease = registry.availability(installed(['facilities']))
  // Then the duplicate changes nothing and releasing is idempotent
  Approval.verify(import.meta.url, 'duplicate', { second, beforeRelease, afterRelease })
})

test('registering several contexts is all or nothing', () => {
  // Given a valid context followed by a malformed one
  const registry = new ExtractionRegistry()
  const covenants = facilities({ key: 'covenant_monitoring' })
  // When both are registered together
  const result = registerContexts(registry, [covenants, facilities({ key: 'Bad Key' })])
  // Then the refusal is returned and the valid one was released
  Approval.verify(import.meta.url, 'atomic', { result, left: registry.availability(installed(['facilities'])) })
})
