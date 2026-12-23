/** Each shared value parser on agreement wording, including the cases it must refuse. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/index'
import type { Result } from '@a27/core/primitives'
import { parseMoney } from '#domain/parsers/money'
import { parseRatio } from '#domain/parsers/ratio'
import { parseRate } from '#domain/parsers/rate_bps'
import { parseDate } from '#domain/parsers/calendar_date'
import { parseDuration } from '#domain/parsers/duration'
import { parseClauseRef } from '#domain/parsers/clause_ref'
import { findPartyDefinitions } from '#domain/parsers/party_definition'
import { shiftDecimal, wordAmount, wordNumber } from '#domain/parsers/numbers'
import type { Parsed } from '#domain/parsers/numbers'
import { najdAgreement } from '#tests/fixtures/najd'

/** The value with the exact text it was read from, or the refusal code. */
function show<T>(text: string, parse: (text: string) => Result<Parsed<T>>) {
  const result = parse(text)
  return result.ok ? { value: result.value.value, from: text.slice(result.value.start, result.value.end) } : result.error.code
}
const table = <T>(parse: (text: string) => Result<Parsed<T>>, inputs: readonly string[]) =>
  Object.fromEntries(inputs.map(input => [input, show(input, parse)]))

test('amounts of money keep exact digits and refuse an unclear currency', () => {
  Approval.verify(import.meta.url, 'money', table(parseMoney, [
    'a term loan of SAR 75,000,000.', 'a revolving credit facility of SAR 25,000,000.',
    'USD 1.5 million', '75m SAR', '€2,500,000.50', 'SAR ٧٥٬٠٠٠', 'SAR ١٫٥ million',
    'a fee of $500,000', 'SAR 5,000,000 USD', 'SAR 75,00,000', 'Plot 14, Second Industrial City', '15% of SAR',
  ]))
})

test('ratios keep the stated precision and only a ratio to one is a threshold', () => {
  Approval.verify(import.meta.url, 'ratio', table(parseRatio, [
    'Leverage shall not exceed 3.50:1; and', 'shall not be less than 1.25:1.', 'must not exceed 3.50 to 1',
    'is 3.5x', 'at least 4 times', 'below 2.5:1', 'a ratio of 2:3', 'at 10:30 on the Utilisation Date',
    'no ratio here',
  ]))
})

test('rates become basis points, ranges are refused and per annum is reported, not assumed', () => {
  Approval.verify(import.meta.url, 'rate', table(parseRate, [
    'The Margin is 3.25% per annum, reducing to 3.00% per annum', 'reducing to 3.00% per annum',
    'a margin of 325 bps', '3.125 per cent', '0.5%', 'between 3-4%', '3% to 4% per annum', 'Plot 14',
  ]))
})

test('dates become ISO only when there is one reading', () => {
  Approval.verify(import.meta.url, 'date', table(parseDate, [
    'FACILITY AGREEMENT dated 14 March 2025 between', 'dated 2 September 2025.', 'March 14, 2025',
    'the 31st of December 2025', '2025-03-14', '14/03/2025', '03/04/2026', '04/04/2026', '31 February 2026',
    '31/02/2026', 'Sept. 2, 2025', 'on 1/2/25',
  ]))
})

test('periods read words and figures, and refuse the two when they disagree', () => {
  Approval.verify(import.meta.url, 'duration', table(parseDuration, [
    'Facility A matures sixty (60) months after the Utilisation Date', 'on a rolling twelve-month basis',
    'within 90 days', 'twenty-four months', 'five years', 'sixty (50) months', 'Schedule 2',
  ]))
})

test('clause references match clause tree IDs', () => {
  Approval.verify(import.meta.url, 'clause_ref', table(parseClauseRef, [
    'the maximum Leverage in clause 5(a) is increased', 'Clauses 5(a) and 7.2(b)(ii)', 'clauses 5 to 8',
    'clause 12 (c)', 'as set out in Schedule 2',
  ]))
})

test('defined parties return the legal name and the defined term as written', () => {
  const text = najdAgreement.pages[0].text.split('\n')[0]
  const found = findPartyDefinitions(text).map(row => ({ ...row.value, quoted: text.slice(row.start, row.end) }))
  for (const row of found) assert.equal(text.slice(row.nameStart, row.nameEnd), row.name)
  Approval.verify(import.meta.url, 'parties', {
    najd: found,
    asTerm: findPartyDefinitions('Flint Orchard Ltd, as "Lender", and Juniper Foods (as the "Customer" / "Borrower")').map(row => row.value),
    none: findPartyDefinitions('The Borrower shall ensure that'),
  })
})

test('defined parties keep internal "and" inside legal entity names', () => {
  const upper = 'AGREEMENT dated as of the Signature Date between REPUBLIC OF SEYCHELLES (“Borrower”) and INTERNATIONAL BANK FOR RECONSTRUCTION AND DEVELOPMENT (“Bank”)'
  const upperParties = findPartyDefinitions(upper).map(row => ({ name: row.value.name, terms: row.value.terms }))
  assert.deepEqual(upperParties, [
    { name: 'REPUBLIC OF SEYCHELLES', terms: ['Borrower'] },
    { name: 'INTERNATIONAL BANK FOR RECONSTRUCTION AND DEVELOPMENT', terms: ['Bank'] },
  ])
  const mixed = 'Agreement between State of Piaui (the "Borrower") and International Bank for Reconstruction and Development (the "Bank")'
  const mixedParties = findPartyDefinitions(mixed).map(row => ({ name: row.value.name, terms: row.value.terms }))
  assert.deepEqual(mixedParties, [
    { name: 'State of Piaui', terms: ['Borrower'] },
    { name: 'International Bank for Reconstruction and Development', terms: ['Bank'] },
  ])
})

test('exact decimal helpers never round', () => {
  assert.equal(shiftDecimal('3.25', 2), '325')
  assert.equal(shiftDecimal('3.125', 2), '312.5')
  assert.equal(shiftDecimal('1.5', 6), '1500000')
  assert.equal(shiftDecimal('0.05', 2), '5')
  assert.equal(shiftDecimal('3.00', 2), '300')
  assert.equal(wordNumber('one hundred and twenty'), 120)
  assert.equal(wordNumber('twenty-four'), 24)
  assert.equal(wordNumber('quarterly'), undefined)
})

test('an amount in words is the exact number, or nothing', () => {
  Approval.verify(import.meta.url, 'word_amount', Object.fromEntries([
    'One Hundred Twenty-Five Million', 'one hundred and twenty million five hundred thousand', '120.5 million', '75 Million',
    'Two Billion Three Million', 'million five', 'five thousand two million', 'Zero', '1.2345 thousand', 'SAR 75 Million', 'the Lender',
  ].map(text => [text, wordAmount(text) ?? null])))
})

test('Arabic parsers read Arabic dates, money, rates, ratios, clause refs, and party definitions', () => {
  assert.deepEqual(show('المؤرخة في 14 مارس 2025', parseDate), { value: '2025-03-14', from: '14 مارس 2025' })
  assert.deepEqual(show('في ٢٢ فبراير ٢٠٢٥', parseDate), { value: '2025-02-22', from: '٢٢ فبراير ٢٠٢٥' })
  assert.deepEqual(show('بتاريخ 31 كانون الأول 2026', parseDate), { value: '2026-12-31', from: '31 كانون الأول 2026' })

  assert.deepEqual(show('بمبلغ 75,000,000 ريال سعودي', parseMoney), { value: { amount: '75000000', currency: 'SAR' }, from: '75,000,000 ريال سعودي' })
  assert.deepEqual(show('بقيمة 1.5 مليون دولار أمريكي', parseMoney), { value: { amount: '1500000', currency: 'USD' }, from: '1.5 مليون دولار أمريكي' })
  assert.deepEqual(show('مبلغ 250,000 دينار أردني', parseMoney), { value: { amount: '250000', currency: 'JOD' }, from: '250,000 دينار أردني' })

  assert.deepEqual(show('هامش الربح 3.25% سنوياً', parseRate), { value: { bps: '325', perAnnum: true }, from: '3.25%' })
  assert.deepEqual(show('بنسبة ٣٫٥٠ بالمائة سنويا', parseRate), { value: { bps: '350', perAnnum: true }, from: '٣٫٥٠ بالمائة' })
  assert.deepEqual(show('325 نقطة أساس', parseRate), { value: { bps: '325', perAnnum: false }, from: '325 نقطة أساس' })
  assert.equal(show('من 3% إلى 4% سنوياً', parseRate), 'document_extraction__errors__ambiguous_rate')

  assert.deepEqual(show('لا تتجاوز 3.50:1', parseRatio), { value: '3.50', from: '3.50:1' })
  assert.deepEqual(show('لا تقل عن 1.25 إلى 1', parseRatio), { value: '1.25', from: '1.25 إلى 1' })
  assert.deepEqual(show('لا تقل عن 4 مرات', parseRatio), { value: '4', from: '4 مرات' })

  assert.deepEqual(show('الوارد في البندين 5(أ) و 7.2(ب)', parseClauseRef), { value: ['5(أ)', '7.2(ب)'], from: 'البندين 5(أ) و 7.2(ب)' })
  assert.deepEqual(show('المادة 5(أ) و 5(ب)', parseClauseRef), { value: ['5(أ)', '5(ب)'], from: 'المادة 5(أ) و 5(ب)' })

  const ksa = 'بين شركة النجد للخدمات اللوجستية المحدودة (ويشار إليها فيما بعد بـ "المقترض" / "العميل") وبنك الواحة التجاري (ويشار إليه فيما بعد بـ "الممول" / "المقرض")'
  assert.deepEqual(
    findPartyDefinitions(ksa).map(row => ({ name: row.value.name, terms: row.value.terms })),
    [
      { name: 'شركة النجد للخدمات اللوجستية المحدودة', terms: ['المقترض', 'العميل'] },
      { name: 'بنك الواحة التجاري', terms: ['الممول', 'المقرض'] },
    ],
  )

  const investbank = 'فيما بين الفريق الأول البنك الاستثماري فرع testing color او أي فرع من فروعه ويشار اليه فيما بعد ب)البنك('
  assert.deepEqual(
    findPartyDefinitions(investbank).map(row => ({ name: row.value.name, terms: row.value.terms })),
    [{ name: 'البنك الاستثماري', terms: ['البنك'] }],
  )
})
