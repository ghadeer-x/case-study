/** Critical terms from scans and repayment discrepancies require an explicit decision before import. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/approval'
import { installed } from '#tests/approvals/application/installed'
import { najdAmendment } from '#tests/fixtures/najd'
import { facilitiesContext } from '#extraction/facilities_context'
import {
  decisionKey, ExtractionRegistry, proposeTerms, registerContexts, saveProposal, suggestDocumentKinds,
  type DocumentText, type PageText, type Proposal, type RecordBatch,
} from '@a27/document-extraction'

const rules = new ExtractionRegistry()
if (!registerContexts(rules, [facilitiesContext]).ok) throw Error('Fixture failure: Facilities registration')
const permitted = installed(['facilities'])
const propose = (pages: readonly PageText[], language: DocumentText['language'] = 'en') =>
  proposeTerms(rules, permitted, { revision: 'revision', pages, language }, 'facility_agreement')
const principal = 'property:facilities.facility.commitment_amount'
const amount = (proposal: Proposal) => proposal.reviews.find(review => review.target === principal)
const agreement = 'FACILITY AGREEMENT dated 1 June 2025\n1. Facility A: a term loan of KWD 18,200,000.'
const text = agreement + '\n2. Interest. The Margin is 3.10%.'
const start = text.indexOf('18,200,000')
const scan: PageText = { number: 1, text, origin: 'ocr', ocr: [
  { start, end: start + 10, confidence: 39, retry: { text: '18,700,000', confidence: 98 } },
  { start: text.indexOf('3.10'), end: text.indexOf('3.10') + 5, confidence: 100 },
] }

test('a single OCR reading needs a person even at 100% confidence, and a differing retry never replaces it', () => {
  // Given the same page read as typed text and through OCR
  const native = propose([{ origin: 'native', number: 1, text }])
  const scanned = propose([scan])
  // When an OCR word is missing metadata the page origin still applies
  const noScores = propose([{ number: 1, origin: 'ocr', text }])
  // Then critical findings keep the original quote, and native figures can settle
  const found = (p: Proposal) => Object.fromEntries(p.reviews.filter(row => row.findings.length).map(row =>
    [row.target.split('.').at(-1), [row.gap, row.findings[0].value, row.findings[0].evidence[0].quote].join(' · ')]))
  assert.deepEqual(scanned.rejected, [])
  assert.equal(scanned.records.some(r => r.values.some(v => v.target === principal)), false)
  assert.deepEqual(amount(scanned)?.reasons, ['facilities.scan_disagreement'])
  assert.deepEqual(scanned.reviews.find(row => row.target.endsWith('.currency'))?.reasons, ['facilities.scan_review'])
  const sameDigits = propose([{ ...scan, ocr: [{ start, end: start + 10, confidence: 41,
    retry: { text: '١٨٬٢٠٠٬٠٠٠', confidence: 99 } }] }])
  assert.equal(amount(sameDigits)?.gap, 'uncertain')
  Approval.verify(import.meta.url, 'figures', { native: found(native), scan: found(scanned), noScores: found(noScores) })
})

test('a stray parenthesis moving across an Arabic amount leaves the digits unchanged, while signs and percentages matter', () => {
  // Given a word cut at the leading parenthesis, then read with the closing one instead
  const grant = 'اتفاقية قرض\nقرضاً يوازي (18,200,000 د.ك)\nيدفع فائدة سنوية بواقع إثنين )2('
  const from = grant.indexOf('(18'), rate = grant.indexOf(')2(')
  const read = (retry: string) => propose([{ number: 5, origin: 'ocr', text: grant, ocr: [
    { start: from, end: from + 11, confidence: 65, retry: { text: retry, confidence: 95 } },
    { start: rate, end: rate + 3, confidence: 47, retry: { text: '(%2)', confidence: 83 } },
  ] }], 'ar')
  // When the words differ only in grouping, bidi controls and script
  for (const alternate of ['18,200,000)', '\u200f١٨٬٢٠٠٬٠٠٠)\u200e', '18 200 000', '18200000']) {
    const proposal = read(alternate)
    assert.equal(amount(proposal)?.gap, 'uncertain')
    assert.equal(proposal.reviews.find(row => row.target.endsWith('.currency'))?.gap, 'uncertain')
    assert.equal(proposal.reviews.find(row => row.target.endsWith('.pricing_term'))?.gap, 'conflict')
  }
  // Then a minus, an accounting negative or a changed separator still produces a conflict
  for (const alternate of ['-18,200,000', '(18,200,000)', '18,200.000', '18,20,0000']) {
    assert.equal(amount(read(alternate))?.gap, 'conflict')
  }
})

test('only a decision on the disputed amount can reach the save batch', async () => {
  // Given a complete review except for one disagreement
  const proposal = propose([scan])
  const reading = amount(proposal)
  assert.ok(reading)
  const key = decisionKey(reading.record, reading.target)
  const reviews: Record<string, string | null> = {}
  for (const row of proposal.reviews) {
    if (row.target === principal) continue
    const found = row.findings[0]?.value
    reviews[decisionKey(row.record, row.target)] = typeof found === 'string' ? found : row.required ? 'chosen' : null
  }
  const written: unknown[] = []
  const batch: RecordBatch = { async save(_, steps) {
    written.push({
      amount: steps.find(step => step.values.commitment_amount)?.values.commitment_amount,
      evidence: steps.find(step => step.values.field === 'commitment_amount')?.values.quote,
    })
    return { ok: true, value: Object.fromEntries(steps.map(step => [step.ref, { id: step.ref }])) }
  } }
  const save = () => saveProposal(rules, permitted, batch, { requestId: 'save', proposal, decisions: { reviews } })
  // When the decision is missing, skipped or blank, the whole batch is refused
  for (const answer of [undefined, null, '  ']) {
    if (answer !== undefined) reviews[key] = answer
    const result = await save()
    assert.equal(result.ok ? 'saved' : result.error.code, 'document_extraction__errors__undecided_review')
  }
  assert.deepEqual(written, [])
  // Then only the amount the person entered is saved
  reviews[key] = '18250000'
  const saved = await save()
  assert.equal(saved.ok, true, JSON.stringify(saved))
  assert.deepEqual(written, [{ amount: '18250000', evidence: undefined }])
  // A confirmed reading, unlike an entered correction, can cite the original passage
  reviews[key] = '18200000'
  const confirmed = await save()
  assert.ok(confirmed.ok)
  assert.deepEqual(written[1], { amount: '18200000', evidence: 'KWD 18,200,000' })
})

test('only a complete principal schedule for the same currency can contradict a single term loan', () => {
  // Given an exact fraction of a Kuwaiti dinar and an even principal repayment
  const schedule = (terms: string, opening = agreement) => propose([{ number: 1, origin: 'native', text: opening + '\n2. ' + terms }])
  const equal = 'The principal is repayable in 40 equal semi-annual instalments of KWD 455,000 each.'
  const rows = 'Principal repayment schedule (KWD)\n1 10,000,000\n2 8,199,999.999\nTotal 18,200,000'
  // When a stated total or row disagrees, keep the original amount and the conflicting evidence
  const mismatch = schedule(equal.replace('455,000', '435,000'))
  assert.equal(amount(mismatch)?.findings[0]?.value, '18200000')
  assert.ok(amount(mismatch)?.evidence.some(e => e.quote.includes('435,000')))
  assert.equal(amount(schedule('40 equal principal instalments of KWD 435,000 each.'))?.gap, 'conflict')
  assert.equal(amount(schedule('40 equal instalments of KWD 435,000 each.')), undefined)
  assert.equal(amount(schedule(rows.replace('Total 18,200,000', 'Total USD 18,200,000'))), undefined)
  assert.equal(amount(schedule(rows.replace('Principal', 'Partial principal'))), undefined)
  // Then transaction currency, separate tranches and whether interest is included matter
  const cases = {
    matching: schedule(equal), changed: mismatch, rowDisagrees: schedule(rows),
    exact: schedule(rows.replace('8,199,999.999', '8,200,000.000')),
    otherCurrency: schedule(equal.replace('KWD', 'USD').replace('455,000', '435,000')),
    interestIncluded: schedule(equal.replace('principal', 'principal and interest').replace('455,000', '435,000')),
    revolver: schedule(equal.replace('455,000', '435,000'), agreement.replace('term loan', 'revolving credit facility')),
    several: schedule(rows, agreement + '\nFacility B: a term loan of KWD 99,000.'),
  }
  Approval.verify(import.meta.url, 'repayment', Object.fromEntries(Object.entries(cases).map(([name, p]) =>
    [name, amount(p)?.gap ?? 'undisputed'])))
})

test('a matching schedule on a separate scanned page still needs a visual check of the instalments', () => {
  // Given a typed agreement with its repayment terms supplied as a scan
  const opening: PageText = { number: 1, origin: 'native', text: agreement }
  const stated = '40 equal principal instalments of KWD 455,000 each.'
  const table = 'Principal repayment schedule (KWD)\n1 9,100,000\n2 9,100,000\nTotal 18,200,000'
  // When the schedule agrees or one of its pages is missing
  for (const terms of [stated, table, table.split('Total')[0]]) {
    const proposal = propose([opening, { number: 2, origin: 'ocr', text: terms }])
    // Then the principal remains undisputed, with the actual instalment available to check
    assert.equal(amount(proposal), undefined)
    const payment = proposal.reviews.find(row => row.target.endsWith('.repayment_profile'))
    assert.equal(payment?.gap, 'uncertain')
    assert.ok(payment.evidence.some(span => span.page === 2 && /455,000|9,100,000/.test(span.quote)))
  }
})

test('an Arabic scan keeps the original principal, fixed interest and unreadable schedule in view', () => {
  // Given a loan grant followed by a separate service fee and a damaged principal table
  const grant = 'اتفاقية قرض\nقرضاً يوازي ثلاثة آلاف دينار كويتي (٣٬٠٠٠ د.ك)\nيدفع فائدة سنوية بواقع اثنين )2(\nيضاف إلى الفائدة )%0.5( سنوياً'
  const table = 'مقدار القسط المستحق سدادا لأصل القرض\nبالدينار الكويتي\n٩٠٠ ١\n١٬٠٠٠ ٢\n١٬٠٠٠ ٣\n٣٬٠٠٠ المجموع'
  // When the repayment figures disagree
  const proposal = propose([{ number: 5, origin: 'ocr', text: grant }, { number: 26, origin: 'ocr', text: table }], 'ar')
  // Then both source pages are visible, and a fixed percentage never becomes a margin
  assert.deepEqual(proposal.rejected, [])
  const review = amount(proposal)
  assert.equal(review?.gap, 'conflict')
  assert.equal(review.findings[0]?.value, '3000')
  assert.equal(review.findings[0]?.evidence[0]?.page, 5)
  assert.ok(review.evidence.some(e => e.page === 26 && e.quote.includes('٩٠٠')))
  const price = proposal.reviews.find(row => row.target === 'object:facilities.pricing_term')
  assert.ok(price?.evidence.some(e => e.quote.includes(')2(') && !e.quote.includes('0.5')))
  assert.ok(!proposal.records.some(r => r.values.some(v => v.target.endsWith('.margin_bps'))))
})

test('a damaged Arabic schedule shows the count and rows without inferring their currency or computing a correction', () => {
  // Given an unreadable cover followed by a borrower, a grant, a count and a damaged table
  const pages = ['', '', '', 'بين المقترض والصندوق بموجب هذه الاتفاقية', 'قرضاً يوازي (12,000 د.ك)',
    'يسدد أصل المبلغ المسحوب من القرض على 12 قسطاً نصف سنوي',
    'مقدار القسط المستحق سدادا لأصل القرض\n93 1\n1,000 2\n1,000 12\n12,000 المجموع']
    .map((text, index): PageText => ({ number: index + 1, origin: 'ocr', text }))
  // When the user chooses the suggested agreement type
  assert.equal(suggestDocumentKinds(rules, permitted, { revision: 'loan', language: 'ar', pages })[0]?.kind, 'facility_agreement')
  const proposal = propose(pages, 'ar')
  // Then the count and questionable rows remain visible, with no claim of a proven conflict
  assert.equal(amount(proposal)?.gap, 'uncertain')
  const evidence = proposal.reviews.find(row => row.target.endsWith('.repayment_profile'))?.evidence ?? []
  assert.ok(evidence.some(span => span.page === 6 && span.quote.includes('12')))
  assert.ok(evidence.some(span => span.page === 7 && span.quote.includes('93')))
  const count = pages[5].text.indexOf('12')
  const retried = propose(pages.map(page => page.number !== 6 ? page : { ...page,
    ocr: [{ start: count, end: count + 2, confidence: 95, retry: { text: '17', confidence: 53 } }] }), 'ar')
  assert.equal(retried.reviews.find(row => row.target.endsWith('.repayment_profile'))?.gap, 'conflict')
  // A covering act may name a different amount before the parties to the agreement appear
  const withCover = [{ ...pages[0], text: 'قانون الإجازة للحكومة بتوقيع اتفاقية قرض بمبلغ 500,000 د.ك' }, ...pages.slice(1)]
  assert.deepEqual(amount(propose(withCover, 'ar'))?.findings.map(row => row.value), ['12000'])
})

test('a confirmed amendment keeps test dates as a list, including the limit it changes', async () => {
  // Given a scanned letter with two dates and a temporary covenant threshold
  const proposal = proposeTerms(rules, permitted, { ...najdAmendment,
    pages: najdAmendment.pages.map(page => ({ ...page, origin: 'ocr' })) }, 'amendment_letter', { record: 'agreement-1', known: [] })
  // When the reviewer confirms the readings and chooses the referenced agreement and limit
  const reviews = Object.fromEntries(proposal.reviews.map(row => {
    const found = row.findings[0]?.value
    return [decisionKey(row.record, row.target), typeof found === 'string' ? found : found?.join(', ') ?? 'agreement-1']
  }))
  const references = Object.fromEntries(proposal.records.flatMap(row => row.values
    .filter(item => item.target.startsWith('relationship:')).map(item => [decisionKey(row.record, item.target), 'selected'])))
  const dates: unknown[] = []
  const result = await saveProposal(rules, permitted, { async save(_, steps) {
    for (const step of steps) if (step.values.test_dates) dates.push(step.values.test_dates)
    return { ok: true, value: Object.fromEntries(steps.map(step => [step.ref, { id: step.ref }])) }
  } }, { requestId: 'amendment', proposal, decisions: { references, reviews } })
  // Then a confirmation never converts two dates to a single display string
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(dates, [['2025-12-31', '2026-03-31'], ['2025-12-31', '2026-03-31']])
})
