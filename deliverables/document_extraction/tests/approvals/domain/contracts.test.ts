/** Shape checks for extraction contexts and the evidence spans they cite. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/index'
import { defineContext, type ExtractionContext } from '#domain/contracts/extraction_context'
import { defineExtractor } from '#domain/contracts/extractor'
import { validateContext } from '#domain/contracts/validate_context'
import { spanOf, verifySpan } from '#domain/text/span'
import type { DocumentText } from '#domain/text/document_text'

const covenant = defineExtractor({
  key: 'facilities.covenant', version: 1, documents: ['facility_agreement'],
  targets: ['property:facilities.covenant.metric', 'property:facilities.covenant_limit.threshold'],
  run: () => [],
})
const context = defineContext({
  key: 'facilities', blueprint: { id: 'blueprint-id', name: 'facilities' },
  reading: { documents: [{ key: 'facility_agreement', label: { en: 'Facility agreement', ar: 'اتفاقية تسهيلات' }, recognize: () => 1 }, { key: 'amendment_letter', label: { en: 'Amendment letter', ar: 'خطاب تعديل' }, recognize: () => 0 }],
    lexicon: {}, extractors: [covenant], resolvers: [] },
  saving: {},
})
const reading = (change: Partial<ExtractionContext['reading']>): ExtractionContext => ({ ...context, reading: { ...context.reading, ...change } })
const najd: DocumentText = {
  revision: 'najd-1', language: 'en',
  pages: [{ number: 1, origin: 'native', text: '(a) Leverage shall not exceed 3.50:1; and' }],
}

test('a context is refused at the first malformed part, with its path', () => {
  // Given one valid context and one change for each rule
  const cases: Record<string, ExtractionContext> = {
    valid: context,
    keyWithCapitals: { ...context, key: 'Facilities' },
    noDocuments: reading({ documents: [] }),
    noExtractors: reading({ extractors: [] }),
    repeatedDocument: reading({ documents: [context.reading.documents[0], context.reading.documents[0]] }),
    repeatedExtractor: reading({ extractors: [covenant, covenant] }),
    nextVersionOfExtractor: reading({ extractors: [covenant, { ...covenant, version: 2 }] }),
    extractorVersionZero: reading({ extractors: [{ ...covenant, version: 0 }] }),
    extractorWithoutTargets: reading({ extractors: [{ ...covenant, targets: [] }] }),
    targetWithoutKind: reading({ extractors: [{ ...covenant, targets: ['facilities.covenant.metric'] }] }),
    objectTargetWithMember: reading({ extractors: [{ ...covenant, targets: ['object:facilities.covenant.metric'] }] }),
    propertyTargetWithoutMember: reading({ extractors: [{ ...covenant, targets: ['property:facilities.covenant'] }] }),
    targetInAnotherBlueprint: reading({ extractors: [{ ...covenant, targets: ['property:financing_servicing.financing_contract.purchase_cost'] }] }),
    unknownDocumentKind: reading({ extractors: [{ ...covenant, documents: ['term_sheet'] }] }),
    resolverTargetInAnotherBlueprint: reading({ resolvers: [{
      key: 'facilities.amended_limits', version: 1, targets: ['relationship:directory.person.employer'], run: () => ({}),
    }] }),
    refersToWithReason: reading({ reasons: { 'facilities.too_early': { en: 'Too early.', ar: 'قبل الموعد.' } }, refersTo: {
      relationship: 'relationship:facilities.amendment.agreement', object: 'object:facilities.agreement', with: { 'object:facilities.covenant': 'agreement' } } }),
    refersToProperty: reading({ refersTo: { relationship: 'property:facilities.amendment.clauses', object: 'object:facilities.agreement', with: {} } }),
    refersToRecordInAnotherBlueprint: reading({ refersTo: {
      relationship: 'relationship:facilities.amendment.agreement', object: 'object:facilities.agreement', with: { 'object:financing_servicing.financing_contract': 'agreement' } } }),
    reasonWithCapitals: reading({ reasons: { 'Too early': { en: 'Too early.', ar: 'قبل الموعد.' } } }),
  }
  // When each is validated
  const outcome = Object.fromEntries(Object.entries(cases).map(([name, value]) => {
    const result = validateContext(value)
    return [name, result.ok ? 'accepted' : result.error]
  }))
  // Then only the valid shapes are accepted, and every refusal names its part
  Approval.verify(import.meta.url, 'shape', outcome)
})

test('a span quotes the page exactly, and a stored citation that no longer matches is refused', () => {
  // Given a page and a citation cut from it
  const cut = spanOf(najd, 1, 4, 12)
  assert.ok(cut.ok)
  // When citations are checked against the same document
  const outcome = {
    cut: cut.value,
    same: verifySpan(najd, cut.value).ok,
    editedQuote: verifySpan(najd, { ...cut.value, quote: 'Leverage Ratio' }),
    missingPage: spanOf(najd, 2, 0, 3),
    emptyRange: spanOf(najd, 1, 5, 5),
    pastTheEnd: spanOf(najd, 1, 0, 999),
    negativeStart: spanOf(najd, 1, -1, 3),
  }
  // Then the quote is the exact text and anything else is refused
  Approval.verify(import.meta.url, 'span', outcome)
})
