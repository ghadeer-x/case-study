/**
 * Run contexts over real agreement text and check what reaches the proposal, what goes to review and what is
 * refused. The rules here are test doubles: the real Facilities rules live in areas/private_credit/extraction.
 * @module
 */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { blueprintId, installed } from '#tests/approvals/application/installed'
import { najdAgreement } from '#tests/fixtures/najd'
import { summary } from '#tests/approvals/application/summary'
import { proposeTerms, suggestDocumentKinds, ExtractionRegistry, type Candidate, type RecordKey, type Clause, defineContext, type ExtractionContext, defineExtractor, type Lexicon, defineResolver, matchTerms, parseMoney, parseRate, parseRatio, type DocumentText, type Span } from '@a27/document-extraction'

const lexicon: Lexicon = {
  covenant_metric: { leverage: { terms: ['Leverage'] }, debt_service_cover: { terms: ['Debt Service Cover Ratio'] } },
  comparison: { lte: { terms: ['shall not exceed'] }, gte: { terms: ['shall not be less than'] } },
  test_frequency: { quarterly: { terms: ['quarterly'] } },
  margin: { margin: { terms: ['Margin'] } },
}
const at = (clause: Clause, start: number, end: number): Span =>
  ({ page: clause.span.page, start: clause.span.start + start, end: clause.span.start + end, quote: clause.text.slice(start, end) })
const record = (object: string, key: string): RecordKey => ({ object: 'object:facilities.' + object, key })
const value = (owner: RecordKey, target: string, said: string, evidence: Span, confidence = 0.96): Candidate =>
  ({ kind: 'value', record: owner, target, value: said, evidence, confidence })

const covenant = defineExtractor({
  key: 'facilities.covenant', version: 1, documents: ['facility_agreement'],
  targets: ['property:facilities.covenant.metric', 'property:facilities.covenant.operator',
    'property:facilities.covenant.frequency', 'property:facilities.covenant_limit.threshold',
    'relationship:facilities.covenant_limit.covenant'],
  run(clause, input) {
    const [metric] = matchTerms(clause.text, input.lexicon, 'covenant_metric')
    const operator = metric && matchTerms(clause.text, input.lexicon, 'comparison').find(match => match.start >= metric.end)
    const ratio = operator && parseRatio(clause.text, operator.end)
    if (!metric || !operator || !ratio?.ok) return []
    const confidence = metric.exact && operator.exact ? 0.96 : 0.6
    const owner = record('covenant', metric.value), limit = record('covenant_limit', metric.value + '.base')
    const found: Candidate[] = [
      value(owner, 'property:facilities.covenant.metric', metric.value, at(clause, metric.start, metric.end), confidence),
      value(owner, 'property:facilities.covenant.operator', operator.value, at(clause, operator.start, operator.end), confidence),
      value(limit, 'property:facilities.covenant_limit.threshold', ratio.value.value, at(clause, ratio.value.start, ratio.value.end), confidence),
      { kind: 'link', record: limit, target: 'relationship:facilities.covenant_limit.covenant', to: owner,
        evidence: clause.span, confidence },
    ]
    const parent = clause.parent ? input.clause(clause.parent) : undefined
    const [frequency] = parent ? matchTerms(parent.text, input.lexicon, 'test_frequency') : []
    if (parent && frequency) {
      found.push(value(owner, 'property:facilities.covenant.frequency', frequency.value, at(parent, frequency.start, frequency.end)))
    }
    return found
  },
})

const facility = defineExtractor({
  key: 'facilities.facility', version: 1,
  targets: ['property:facilities.facility.facility_name', 'property:facilities.facility.commitment_amount',
    'property:facilities.facility.currency', 'property:facilities.facility.maturity_definition'],
  run(clause) {
    const found: Candidate[] = []
    const named = /^\(\w\) (Facility ([A-Z])):/.exec(clause.text)
    const money = named && parseMoney(clause.text)
    if (named && money?.ok) {
      const owner = record('facility', named[2]), start = clause.text.indexOf(named[1])
      found.push(value(owner, 'property:facilities.facility.facility_name', named[1], at(clause, start, start + named[1].length)),
        value(owner, 'property:facilities.facility.commitment_amount', money.value.value.amount, at(clause, money.value.start, money.value.end)),
        value(owner, 'property:facilities.facility.currency', money.value.value.currency, at(clause, money.value.start, money.value.end)))
    }
    for (const matures of clause.text.matchAll(/Facility ([A-Z]) matures (.+? after the Utilisation Date)/g)) {
      const start = matures.index + matures[0].indexOf(matures[2])
      found.push(value(record('facility', matures[1]), 'property:facilities.facility.maturity_definition', matures[2],
        at(clause, start, start + matures[2].length)))
    }
    return found
  },
})

const margin = defineExtractor({
  key: 'facilities.margin', version: 1, targets: ['property:facilities.pricing_term.margin_bps'],
  run(clause, input) {
    return matchTerms(clause.text, input.lexicon, 'margin').flatMap(term => {
      const rate = parseRate(clause.text, term.end)
      return rate.ok && rate.value.start - term.end < 8
        ? [value(record('pricing_term', 'agreement'), 'property:facilities.pricing_term.margin_bps', rate.value.value.bps,
          at(clause, rate.value.start, rate.value.end))]
        : []
    })
  },
})

/** Every named facility without a maturity becomes a missing term. Nothing is invented. */
const absentMaturity = defineResolver({
  key: 'facilities.absent_maturity', version: 1, targets: ['property:facilities.facility.maturity_definition'],
  run(candidates) {
    const facilities = new Set(candidates.filter(row => row.record.object === 'object:facilities.facility').map(row => row.record.key))
    const missing = [...facilities].filter(key => !candidates.some(row => row.record.key === key &&
      row.target === 'property:facilities.facility.maturity_definition'))
    return { add: missing.map((key): Candidate => ({ kind: 'gap', record: record('facility', key),
      target: 'property:facilities.facility.maturity_definition', gap: 'missing' })) }
  },
})

const facilitiesContext = (change: Partial<ExtractionContext> = {}) => defineContext({
  key: 'facilities', blueprint: { id: blueprintId('facilities'), name: 'facilities' },
  reading: { documents: [
    { key: 'facility_agreement', label: { en: 'Facility agreement', ar: 'اتفاقية تسهيلات' }, recognize: document => /FACILITY AGREEMENT/.test(document.pages[0]?.text ?? '') ? 0.9 : 0.1 },
    { key: 'amendment_letter', label: { en: 'Amendment letter', ar: 'خطاب تعديل' }, recognize: document => /AMENDMENT LETTER/.test(document.pages[0]?.text ?? '') ? 0.9 : 0 },
  ],
  lexicon: { en: lexicon }, extractors: [covenant, facility, margin], resolvers: [absentMaturity] }, saving: {}, ...change,
})

/** One broken rule for each contract check, all on clause 7. */
const law = (clause: Clause) => clause.id === '7' ? at(clause, 18, clause.text.length - 1) : undefined
const faulty = defineContext({
  key: 'faulty', blueprint: { id: blueprintId('facilities'), name: 'facilities' },
  saving: {},
  reading: { documents: [{ key: 'facility_agreement', label: { en: 'Facility agreement', ar: 'اتفاقية تسهيلات' }, recognize: () => 0 }], lexicon: { en: {} },
  extractors: [
    defineExtractor({ key: 'faulty.undeclared', version: 1, targets: ['property:facilities.agreement.title'],
      run: clause => { const span = law(clause); return span ? [value(record('agreement', 'agreement'), 'property:facilities.agreement.governing_law', span.quote, span)] : [] } }),
    defineExtractor({ key: 'faulty.wrong_record', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: clause => { const span = law(clause); return span ? [value(record('facility', 'A'), 'property:facilities.agreement.governing_law', span.quote, span)] : [] } }),
    defineExtractor({ key: 'faulty.invented_quote', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: clause => { const span = law(clause); return span ? [value(record('agreement', 'agreement'), 'property:facilities.agreement.governing_law', 'England', { ...span, quote: 'The laws of England' })] : [] } }),
    defineExtractor({ key: 'faulty.foreign_link', version: 1, targets: ['relationship:facilities.covenant_limit.covenant'],
      run: clause => clause.id === '7' ? [{ kind: 'link', record: record('covenant_limit', 'x'), target: 'relationship:facilities.covenant_limit.covenant',
        to: { object: 'object:financing_servicing.financing_contract', key: 'x' }, evidence: clause.span, confidence: 1 }] : [] }),
    defineExtractor({ key: 'faulty.throws', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: clause => { if (clause.id === '7') throw new Error('boom'); return [] } }),
    defineExtractor({ key: 'faulty.honest', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: clause => { const span = law(clause); return span ? [value(record('agreement', 'agreement'), 'property:facilities.agreement.governing_law', span.quote, span)] : [] } }),
  ],
  resolvers: [
    defineResolver({ key: 'faulty.resolver_throws', version: 1, targets: ['property:facilities.agreement.governing_law'], run: () => { throw new Error('boom') } }),
    defineResolver({ key: 'faulty.resolver_invents', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: () => ({ add: [value(record('agreement', 'agreement'), 'property:facilities.agreement.governing_law', 'England',
        { page: 1, start: 0, end: 7, quote: 'England' })] }) }),
    defineResolver({ key: 'faulty.resolver_withdraws', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: ([first]) => ({ withdraw: [first] }) }),
    defineResolver({ key: 'faulty.resolver_withdraws_unknown', version: 1, targets: ['property:facilities.agreement.governing_law'],
      run: () => ({ withdraw: [{ kind: 'gap', record: record('agreement', 'agreement'), target: 'property:facilities.agreement.governing_law', gap: 'missing' }] }) }),
  ] },
})

function registry(...contexts: ExtractionContext[]) {
  const result = new ExtractionRegistry()
  for (const context of contexts) if (!result.register(context).ok) throw Error('Fixture failure: ' + context.key)
  return result
}

test('Najd: values settle with their quotes, the facility with no maturity goes to review, and nothing is invented', () => {
  // Given the facilities rules, and a Loan Servicing context the person may not use
  const servicing = facilitiesContext({ key: 'servicing', blueprint: { id: blueprintId('financing_servicing'), name: 'facilities' } })
  const rules = registry(facilitiesContext(), servicing)
  // When the person confirms the document is a facility agreement
  const suggested = suggestDocumentKinds(rules, installed(['facilities']), najdAgreement)
  const proposal = proposeTerms(rules, installed(['facilities']), najdAgreement, 'facility_agreement')
  // Then both covenants, both facilities and the margin settle; B's maturity is missing; servicing is reported
  Approval.verify(import.meta.url, 'najd', { suggested, ...summary(proposal) })
})

test('two passages that disagree withhold the value, and an OCR slip lowers it to review', () => {
  // Given a signed schedule and a draft summary that disagree, and a scanned covenant with a misread word
  const mosaic: DocumentText = { revision: 'mosaic-1', language: 'en', pages: [
    { number: 1, origin: 'native', text: '3. Interest. The Margin: 310 bps per annum under the signed Schedule A.' },
    { number: 2, origin: 'ocr', text: '9. Summary. The Margin: 350 bps per annum (draft).\n10. Covenants. Tested quarterly: (a) Leverege shall not exceed 3.00:1.' },
  ] }
  // When the terms are proposed
  const proposal = proposeTerms(registry(facilitiesContext()), installed(['facilities']), mosaic, 'facility_agreement')
  // Then the margin is a conflict with both quotes, and the misread leverage is uncertain rather than settled
  Approval.verify(import.meta.url, 'conflict', summary(proposal))
})

test('a rule that breaks its contract is rejected visibly, a failing resolver changes nothing and a withdrawal is recorded', () => {
  // Given one honest rule among rules that break each contract check
  const proposal = proposeTerms(registry(faulty), installed(['facilities']), najdAgreement, 'facility_agreement')
  // Then each breach is listed with its rule, the invented quote is refused, and the honest value is withdrawn by name
  Approval.verify(import.meta.url, 'contract', summary(proposal))
})

test('a context runs only for its document kinds and only with a lexicon in the document language', () => {
  // Given the same agreement marked as Arabic, and a document kind no context reads
  const arabic: DocumentText = { ...najdAgreement, language: 'ar' }
  const rules = registry(facilitiesContext())
  // When terms are proposed
  Approval.verify(import.meta.url, 'scope', {
    arabic: summary(proposeTerms(rules, installed(['facilities']), arabic, 'facility_agreement')),
    termSheet: summary(proposeTerms(rules, installed(['facilities']), najdAgreement, 'term_sheet')),
    notPermitted: summary(proposeTerms(rules, installed([]), najdAgreement, 'facility_agreement')),
  })
})
