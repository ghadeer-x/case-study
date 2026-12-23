/**
 * The built-in Facilities rules on the Najd agreement and amendment letter, and on the cases that must go to review.
 * The expected Najd values are those stated in the Private Credit README and EVALUATION.md; the labelled
 * gold.json those pages mention is not in the repository.
 * @module
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/approval'
import { installed } from '#tests/approvals/application/installed'
import { summary } from '#tests/approvals/application/summary'
import { najdAgreement, najdAmendment } from '#tests/fixtures/najd'
import { proposeTerms, suggestDocumentKinds, ExtractionRegistry, type Proposal, type DocumentText, type KnownRecord, registerContexts } from '@a27/document-extraction'
import { facilitiesContext } from '#extraction/facilities_context'

const rules = new ExtractionRegistry()
if (!registerContexts(rules, [facilitiesContext]).ok) throw Error('Fixture failure: built-in contexts')
const permitted = installed(['facilities'])
const propose = (document: DocumentText, kind: string, known?: readonly KnownRecord[]) => proposeTerms(rules, permitted, document, kind, known && { record: 'agreement-1', known })
const page = (revision: string, text: string): DocumentText =>
  ({ revision, language: 'en', pages: [{ number: 1, origin: 'native', text }] })

/** "object key field" → settled value, and "object key field" → gap for each review. */
function answers(proposal: Proposal) {
  const name = (object: string, key: string, target: string) =>
    `${object.replace('object:facilities.', '')} ${key} ${target.split('.').at(-1)}`
  return {
    settled: Object.fromEntries(proposal.records.flatMap(row => row.values.map(item =>
      [name(row.record.object, row.record.key, item.target), item.value]))),
    reviews: Object.fromEntries(proposal.reviews.map(row => [name(row.record.object, row.record.key, row.target), row.gap])),
  }
}

test('the built-in Facilities context binds to the installed blueprint', () => {
  const [row] = rules.availability(permitted)
  assert.ok(row.ok, JSON.stringify(row))
})

test('Najd agreement: every stated term settles with its quote, and the terms it does not give go to review', () => {
  // Given the Najd facility agreement
  assert.equal(suggestDocumentKinds(rules, permitted, najdAgreement)[0]?.kind, 'facility_agreement')
  // When the person confirms it is a facility agreement
  const proposal = propose(najdAgreement, 'facility_agreement')
  const { settled, reviews } = answers(proposal)
  // Then the stated terms match the Private Credit README
  assert.deepEqual(settled, {
    'agreement_party beneficiary role': 'beneficiary',
    'agreement_party beneficiary party': 'Najd Logistics Holdings LLC',
    'agreement_party financier role': 'financier',
    'agreement_party financier party': 'Al-Waha Commercial Bank',
    'agreement agreement agreement_date': '2025-03-14',
    'agreement agreement title': 'FACILITY AGREEMENT dated 14 March 2025',
    'agreement agreement governing_law': 'Kingdom of Saudi Arabia',
    'facility A facility_name': 'Facility A',
    'facility A draw_structure': 'term',
    'facility A commitment_amount': '75000000',
    'facility A currency': 'SAR',
    'facility A utilisation_definition': 'the date the Lender confirms satisfaction of all conditions precedent',
    'facility A maturity_definition': 'sixty (60) months after the Utilisation Date',
    'facility A repayment_profile': 'quarterly instalments as set out in Schedule 2',
    'facility B facility_name': 'Facility B',
    'facility B draw_structure': 'revolving',
    'facility B commitment_amount': '25000000',
    'facility B currency': 'SAR',
    'pricing_term agreement rate_type': 'interest',
    'pricing_term agreement benchmark': '3-month SAIBOR',
    'pricing_term agreement margin_bps': '325',
    'margin_step agreement.1 margin_bps': '300',
    'margin_step agreement.1 condition':
      'for any Interest Period commencing after delivery of a Compliance Certificate showing Leverage below 2.5:1',
    'covenant leverage clause': '5(a)',
    'covenant leverage metric': 'leverage',
    'covenant leverage operator': 'lte',
    'covenant leverage frequency': 'quarterly',
    'covenant leverage basis': 'rolling twelve-month basis',
    'covenant_limit leverage threshold': '3.50',
    'covenant_limit leverage effective_date': '2025-03-14',
    'covenant debt_service_cover clause': '5(b)',
    'covenant debt_service_cover metric': 'debt_service_cover',
    'covenant debt_service_cover operator': 'gte',
    'covenant debt_service_cover frequency': 'quarterly',
    'covenant debt_service_cover basis': 'rolling twelve-month basis',
    'covenant_limit debt_service_cover threshold': '1.25',
    'covenant_limit debt_service_cover effective_date': '2025-03-14',
    'security 1 security_type': 'mortgage',
    'security 1 description': 'First-ranking mortgage over the Property at Plot 14, Second Industrial City, Riyadh',
    'security 1 ranking': 'first-ranking',
    'security 2 security_type': 'assignment',
    'security 2 description': "assignment of the Borrower's receivables under the Material Contracts",
  })
  // And Facility B's undefined terms and the receivables ranking are missing, as EVALUATION.md requires, and so are the two
  // schedules the agreement refers to and does not include
  assert.deepEqual(reviews, {
    'facility A repayment_schedule_reference': 'uncertain',
    'facility B utilisation_date': 'missing', 'facility B maturity_date': 'missing',
    'facility B repayment_profile': 'missing', 'security 2 ranking': 'missing',
    'covenant leverage definition_reference': 'uncertain', 'covenant debt_service_cover definition_reference': 'uncertain',
  })
  assert.deepEqual(proposal.rejected, [])
  Approval.verify(import.meta.url, 'najd_agreement', summary(proposal))
})

test('Najd amendment letter: a temporary limit for two test dates that overrides clause 5(a) without changing it', () => {
  // Given the amendment letter
  assert.equal(suggestDocumentKinds(rules, permitted, najdAmendment)[0]?.kind, 'amendment_letter')
  const proposal = propose(najdAmendment, 'amendment_letter')
  const { settled, reviews } = answers(proposal)
  // Then the letter date, effective period and replacement limit match the README
  assert.deepEqual(settled, {
    'amendment letter letter_date': '2025-09-02',
    'amendment letter clauses': ['5(a)'],
    'amendment letter effective_date': '2025-12-31',
    'amendment letter test_dates': ['2025-12-31', '2026-03-31'],
    'amendment letter end_date': '2026-03-31',
    'covenant_limit leverage threshold': '4.00',
    'covenant_limit leverage clause': '5(a)',
    'covenant_limit leverage covenant': 'clause 5(a)',
    'covenant_limit leverage overrides': 'clause 5(a)',
    'covenant_limit leverage effective_date': '2025-12-31',
    'covenant_limit leverage test_dates': ['2025-12-31', '2026-03-31'],
    'covenant_limit leverage end_date': '2026-03-31',
  })
  // And the letter does not say which agreement it amends, so a person chooses
  assert.deepEqual(reviews, { 'amendment letter agreement': 'missing' })
  Approval.verify(import.meta.url, 'najd_amendment', summary(proposal))
})

test('what must not settle: disagreement, hedged covenant names, unclear money and pricing conditions', () => {
  const cases = {
    // Mosaic: the signed schedule and the draft summary disagree on the margin
    mosaic: propose({ revision: 'mosaic-1', language: 'en', pages: [
      { number: 1, origin: 'native', text: 'FACILITY AGREEMENT dated 1 June 2025.\n3. Interest. The Margin: 310 bps per annum.' },
      { number: 2, origin: 'native', text: '9. Summary. The Margin: 350 bps per annum (draft).' },
    ] }, 'facility_agreement'),
    // Leverage known only by a candidate name, and an OCR misreading
    candidateMetric: propose(page('candidate-1', '5. Financial Covenants. Tested quarterly: (a) Net Debt to EBITDA shall not exceed 3.50:1; and (b) Debt Servce Cover Ratio shall not be less than 1.20:1.'), 'facility_agreement'),
    // A dollar sign alone could be any dollar
    unclearMoney: propose(page('money-1', '1. Facilities. (a) Facility A: a term loan of $50,000,000.'), 'facility_agreement'),
    // "Leverage below 2.5:1" outside a covenants clause is a condition, not a covenant
    conditionOnly: propose(page('condition-1', '3. Interest. The Margin is 2.00% per annum, reducing to 1.75% per annum after a Compliance Certificate showing Leverage below 2.5:1.'), 'facility_agreement'),
  }
  Approval.verify(import.meta.url, 'must_not_settle', Object.fromEntries(Object.entries(cases).map(([key, proposal]) => [key, summary(proposal)])))
})

test('nothing the Suite requires or expects goes missing in silence', () => {
  const cases = {
    // Only a title: every required term, and each kind of record an agreement usually has, is asked for
    titleOnly: propose(page('title-1', 'FACILITY AGREEMENT dated 1 June 2025.'), 'facility_agreement'),
    // Parties under other names, a facility type nobody declared and a covenant with no test basis
    otherWords: propose(page('words-1', 'FACILITY AGREEMENT dated 1 June 2025 between Rimal LLC (the "Buyer") and Dana Bank (the "Seller").\n1. Facilities\n(a) Facility A: a bridge facility of SAR 60,000,000.\n5. Financial Covenants\nTested quarterly: Leverage shall not exceed 3.50:1.'), 'facility_agreement'),
    // A letter that gives only its date
    letter: propose(page('letter-1', 'AMENDMENT LETTER dated 2 September 2025.'), 'amendment_letter'),
  }
  Approval.verify(import.meta.url, 'required', Object.fromEntries(Object.entries(cases).map(([key, { records, reviews }]) => [key, {
    records: records.map(row => row.record.object.replace('object:facilities.', '') + ' ' + row.record.key),
    asked: reviews.map(row => `${row.record.key}: ${row.target.replace('facilities.', '')} ${row.gap}${row.required ? ', required' : ''}`),
  }])))
})

test('the governing law is the law alone, however the clause states it', () => {
  // Given the law named alone, in the standard sentence, without a heading, and a clause governed by a schedule
  const cases = ['7. Governing Law\nEnglish law.', '7. Governing Law. The laws of the Kingdom of Saudi Arabia.',
    '7. Governing Law\nThis Agreement and any non-contractual obligations arising out of or in connection with it are governed by English law.',
    '12.1 This Agreement is governed by, and shall be construed in accordance with, the laws of the Dubai International Financial Centre.',
    '4. Repayment. Instalments are governed by Schedule 2.']
  // When each agreement is read, then only the law is kept, and the schedule is not one
  assert.deepEqual(cases.map(text => answers(propose(page('law-1', 'FACILITY AGREEMENT dated 1 June 2025.\n' + text), 'facility_agreement'))
    .settled['agreement agreement governing_law'] ?? null),
  ['English law', 'Kingdom of Saudi Arabia', 'English law', 'Dubai International Financial Centre', null])
})

/** What a person is asked and why, beside what settled. */
function asked(proposal: Proposal) {
  const { settled } = answers(proposal)
  return { settled, reviews: proposal.reviews.filter(row => !row.required || row.reasons.length).map(row =>
    `${row.record.key}: ${row.target.replace('facilities.', '')} ${row.gap}${row.reasons.length ? ', ' + row.reasons.join(', ') : ''}` +
    (row.findings.length ? ' ' + JSON.stringify(row.findings.map(item => item.value)) : '')), rejected: proposal.rejected }
}

test('a document that contradicts itself is a question with its reason, never a value', () => {
  // Given amounts that disagree or lack a currency, and covenants and securities no rule reads
  const cases = {
    wordsAndFigures: '1. Facilities\n(a) Facility A: a term loan of SAR 120,000,000 (Saudi Riyals One Hundred Twenty-Five Million).',
    wordsAgree: '1. Facilities\n(a) Facility A: a term loan of SAR 120,000,000 (Saudi Riyals One Hundred Twenty Million).',
    noCurrency: '1. Facilities\n(a) Facility A: a term loan of SAR 120,000,000.\n(b) Facility B: a revolving credit facility of 15,000,000.',
    unreadCovenant: '5. Financial Covenants\nTested quarterly:\n(a) Leverage shall not exceed 3.75:1; and\n(b) the Borrower shall maintain adequate insurance at all times.',
    noFigure: '5. Financial Covenants\nTested quarterly:\n(a) Minimum Liquidity shall be maintained at a level agreed between the parties from time to time.',
    unreadSecurity: '6. Security\n(a) First-ranking mortgage over the Property.\n(b) a letter of comfort from the Sponsor.',
    // The dates are stated, so neither the definition nor the period is asked about
    statedDates: '1. Facilities\n(a) Facility A: a term loan of SAR 120,000,000.\n2. Utilisation\nFacility A shall be drawn on 1 February 2025.\n4. Repayment\nFacility A matures on 1 February 2029 (48 months after the Utilisation Date).',
  }
  // When each is read
  Approval.verify(import.meta.url, 'contradictions', Object.fromEntries(Object.entries(cases).map(([key, text]) =>
    [key, asked(propose(page('case-1', 'FACILITY AGREEMENT dated 1 June 2025.\n' + text), 'facility_agreement'))])))
})

test('a letter lists every clause it changes, and a change no rule reads is shown to a person', () => {
  // Given a letter that changes a margin, a maturity and a covenant, and one dated before its agreement
  const several = page('letter-2', `SECOND AMENDMENT LETTER
Dated 20 November 2025. Further amending the Facility Agreement dated 10 January 2025.
1. Amendments Effective 1 December 2025
(a) Clause 3 (Interest): The Margin is reduced to 3.15% per annum.
(b) Clause 4 (Repayment): The Final Maturity Date of Facility A is extended by twelve (12) months to
1 February 2030.
(c) Clause 5(a) (Financial Covenants): Maximum Leverage is tightened from 4.00:1 to 3.50:1 permanently from 31 December 2025.`)
  const early = page('letter-3', 'AMENDMENT LETTER dated 10 May 2025, amending the Facility Agreement dated 1 June 2025. The maximum Leverage in clause 5(b) is increased to 4.25:1 with effect from 30 September 2025.')
  // When each is read, then the new ratio is the limit and the dates that contradict are a question
  Approval.verify(import.meta.url, 'letters', { several: asked(propose(several, 'amendment_letter')), early: asked(propose(early, 'amendment_letter')) })
})

test('beside the agreement a person names, a letter that cites the wrong clause waits for them', () => {
  // Given a saved agreement whose clause 5(b) is the debt service covenant
  const covenant = (metric: string, clause?: string): KnownRecord => ({ object: 'object:facilities.covenant', values: { metric, clause } })
  const agreement: KnownRecord = { object: 'object:facilities.agreement', values: { agreement_date: '2025-06-01' } }
  const letter = (clause: string, date = '2 September 2025') => page('letter-4',
    `AMENDMENT LETTER dated ${date}. With effect from 30 September 2025, the maximum Leverage in clause ${clause} is increased to 4.25:1.`)
  const saved = [agreement, covenant('leverage', '5(a)'), covenant('debt_service_cover', '5(b)')]
  const limit = (proposal: Proposal) => ({ settled: answers(proposal).settled['covenant_limit leverage threshold'] ?? null,
    reasons: proposal.reviews.flatMap(row => row.reasons) })
  // When Leverage is changed "in clause 5(b)", then the limit is a question. The right clause, or nothing to compare with, is not.
  assert.deepEqual({
    wrongClause: limit(propose(letter('5(b)'), 'amendment_letter', saved)),
    rightClause: limit(propose(letter('5(a)'), 'amendment_letter', saved)),
    notNamedYet: limit(propose(letter('5(b)'), 'amendment_letter')),
    savedWithoutClauses: limit(propose(letter('5(b)'), 'amendment_letter', [agreement, covenant('leverage'), covenant('debt_service_cover')])),
    datedBeforeIt: limit(propose(letter('5(a)', '10 May 2025'), 'amendment_letter', saved)),
  }, {
    wrongClause: { settled: null, reasons: ['facilities.clause_of_another_covenant'] },
    rightClause: { settled: '4.25', reasons: [] },
    notNamedYet: { settled: '4.25', reasons: [] },
    savedWithoutClauses: { settled: '4.25', reasons: [] },
    datedBeforeIt: { settled: '4.25', reasons: ['facilities.letter_before_agreement'] },
  })
})
