/**
 * Deterministic Arabic extraction rules for facility agreements and amendment letters:
 * parties, facilities, pricing, covenants (V-S-O and S-V-O orders + monetary limits),
 * security, missing attachments, and amendment overrides/contradictions.
 * @module
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installed } from '#tests/approvals/application/installed'
import {
  ExtractionRegistry, proposeTerms, registerContexts, suggestDocumentKinds, verifySpan,
  type DocumentText, type KnownRecord, type Proposal,
} from '@a27/document-extraction'
import { facilitiesContext } from '#extraction/facilities_context'

const rules = new ExtractionRegistry()
if (!registerContexts(rules, [facilitiesContext]).ok) throw Error('Fixture failure: built-in contexts')
const permitted = installed(['facilities'])
const propose = (document: DocumentText, kind: string, known?: readonly KnownRecord[]) =>
  proposeTerms(rules, permitted, document, kind, known && { record: 'agreement-ar-1', known })

const arDoc = (revision: string, text: string): DocumentText =>
  ({ revision, language: 'ar', pages: [{ number: 1, origin: 'native', text }] })

function answers(proposal: Proposal) {
  const name = (object: string, key: string, target: string) =>
    `${object.replace('object:facilities.', '')} ${key} ${target.split('.').at(-1)}`
  return {
    settled: Object.fromEntries(proposal.records.flatMap(row => row.values.map(item =>
      [name(row.record.object, row.record.key, item.target), item.value]))),
    reviews: Object.fromEntries(proposal.reviews.map(row =>
      [name(row.record.object, row.record.key, row.target), row.gap])),
    reasons: Object.fromEntries(proposal.reviews.filter(row => row.reasons.length).map(row =>
      [name(row.record.object, row.record.key, row.target), row.reasons])),
  }
}

function assertAllQuotesVerified(document: DocumentText, proposal: Proposal) {
  const spans = [
    ...proposal.records.flatMap(rec => [
      ...rec.values.flatMap(v => v.evidence),
      ...rec.links.flatMap(l => l.evidence),
    ]),
    ...proposal.reviews.flatMap(rev => [
      ...rev.evidence,
      ...rev.findings.flatMap(f => f.evidence),
    ]),
  ]
  for (const span of spans) {
    assert.ok(verifySpan(document, span).ok, `Unverified quote on p.${span.page}: ${JSON.stringify(span.quote)}`)
  }
}

test('Arabic KSA Murabaha facility agreement settles every stated term with verified quotes and flags missing terms/schedules', () => {
  const document = arDoc('ar-najd-1', `اتفاقية تسهيلات مرابحة المؤرخة في 14 مارس 2025 بين شركة النجد للخدمات اللوجستية المحدودة (ويشار إليها فيما بعد بـ "المقترض" / "العميل") وبنك الواحة التجاري (ويشار إليه فيما بعد بـ "الممول" / "المقرض").

1. التسهيلات
(أ) التسهيل أ: تسهيل مرابحة بمبلغ 75,000,000 ريال سعودي.
(ب) التسهيل ب: تسهيل ائتماني دوار بمبلغ 25,000,000 ريال سعودي.

2. السحب والاستحقاق والسداد
يُسحب التسهيل أ في 1 يونيو 2025. يستحق التسهيل أ بعد 60 شهراً من تاريخ السحب، الموافق 1 يونيو 2030. يُسدد التسهيل أ على أقساط ربع سنوية متساوية وفقاً للملحق 2.

3. معدل الربح
يحتسب الربح على أساس سايبور لمدة 3 أشهر زائد 3.25% سنوياً، ينخفض إلى 3.00% سنوياً بعد تقديم شهادة التزام تثبت انخفاض الرافعة المالية دون 2.50:1.

5. التعهدات المالية
تُختبر التعهدات التالية ربع سنوياً على أساس موحد لاثني عشر شهراً متتالية (باستثناء الفقرة (ج)، تختبر في نهاية كل ربع سنة):
(أ) يجب ألا تتجاوز نسبة الرافعة المالية 3.50:1.
(ب) نسبة تغطية خدمة الدين لا تقل عن 1.25:1.
(ج) صافي القيمة الدفترية الملموسة لا يقل عن 150,000,000 ريال سعودي.
«نسبة الرافعة المالية» و«نسبة تغطية خدمة الدين» لها المعاني الواردة في الملحق 4.

6. الضمانات
(أ) رهن عقاري من الدرجة الأولى على العقار بالمدينة الصناعية الثانية بالرياض؛
(ب) رهن أسهم الشركة التابعة؛
(ج) حوالة حقوق المستحقات الناشئة عن العقود الجوهرية.

7. النظام الواجب التطبيق
تخضع هذه الاتفاقية وتفسر وفقاً لأنظمة المملكة العربية السعودية.`)

  assert.equal(suggestDocumentKinds(rules, permitted, document)[0]?.kind, 'facility_agreement')
  const proposal = propose(document, 'facility_agreement')
  const { settled, reviews, reasons } = answers(proposal)

  assert.deepEqual(proposal.rejected, [])
  assertAllQuotesVerified(document, proposal)

  assert.deepEqual(settled, {
    'agreement_party beneficiary role': 'beneficiary',
    'agreement_party beneficiary party': 'شركة النجد للخدمات اللوجستية المحدودة',
    'agreement_party financier role': 'financier',
    'agreement_party financier party': 'بنك الواحة التجاري',
    'agreement agreement agreement_date': '2025-03-14',
    'agreement agreement title': 'اتفاقية تسهيلات مرابحة المؤرخة في 14 مارس 2025',
    'agreement agreement governing_law': 'أنظمة المملكة العربية السعودية',
    'facility أ facility_name': 'التسهيل أ',
    'facility أ financing_form': 'murabaha',
    'facility أ commitment_amount': '75000000',
    'facility أ currency': 'SAR',
    'facility أ utilisation_date': '2025-06-01',
    'facility أ maturity_definition': 'بعد 60 شهراً من تاريخ السحب',
    'facility أ maturity_date': '2030-06-01',
    'facility أ repayment_profile': 'أقساط ربع سنوية متساوية وفقاً للملحق 2',
    'facility ب facility_name': 'التسهيل ب',
    'facility ب draw_structure': 'revolving',
    'facility ب commitment_amount': '25000000',
    'facility ب currency': 'SAR',
    'pricing_term agreement rate_type': 'profit_rate',
    'pricing_term agreement benchmark': 'سايبور لمدة 3 أشهر',
    'pricing_term agreement margin_bps': '325',
    'margin_step agreement.1 margin_bps': '300',
    'margin_step agreement.1 condition': 'بعد تقديم شهادة التزام تثبت انخفاض الرافعة المالية دون 2.50:1',
    'covenant leverage clause': '5(أ)',
    'covenant leverage metric': 'leverage',
    'covenant leverage operator': 'lte',
    'covenant leverage frequency': 'quarterly',
    'covenant leverage basis': 'موحد لاثني عشر شهراً متتالية',
    'covenant_limit leverage threshold': '3.50',
    'covenant_limit leverage effective_date': '2025-03-14',
    'covenant debt_service_cover clause': '5(ب)',
    'covenant debt_service_cover metric': 'debt_service_cover',
    'covenant debt_service_cover operator': 'gte',
    'covenant debt_service_cover frequency': 'quarterly',
    'covenant debt_service_cover basis': 'موحد لاثني عشر شهراً متتالية',
    'covenant_limit debt_service_cover threshold': '1.25',
    'covenant_limit debt_service_cover effective_date': '2025-03-14',
    'covenant tangible_net_worth clause': '5(ج)',
    'covenant tangible_net_worth metric': 'tangible_net_worth',
    'covenant tangible_net_worth operator': 'gte',
    'covenant tangible_net_worth frequency': 'quarterly',
    'covenant tangible_net_worth basis': 'point in time',
    'covenant_limit tangible_net_worth threshold': '150000000',
    'covenant_limit tangible_net_worth currency': 'SAR',
    'covenant_limit tangible_net_worth effective_date': '2025-03-14',
    'security أ security_type': 'mortgage',
    'security أ description': 'رهن عقاري من الدرجة الأولى على العقار بالمدينة الصناعية الثانية بالرياض',
    'security أ ranking': 'first-ranking',
    'security ب security_type': 'share_pledge',
    'security ب description': 'رهن أسهم الشركة التابعة',
    'security ج security_type': 'assignment',
    'security ج description': 'حوالة حقوق المستحقات الناشئة عن العقود الجوهرية',
  })

  assert.deepEqual(reviews, {
    'facility أ repayment_schedule_reference': 'uncertain',
    'facility ب utilisation_date': 'missing',
    'facility ب maturity_date': 'missing',
    'facility ب repayment_profile': 'missing',
    'covenant leverage definition_reference': 'uncertain',
    'covenant debt_service_cover definition_reference': 'uncertain',
    'security ب ranking': 'missing',
    'security ج ranking': 'missing',
  })

  assert.deepEqual(reasons['facility أ repayment_schedule_reference'], ['facilities.schedule_not_attached'])
  assert.deepEqual(reasons['covenant leverage definition_reference'], ['facilities.schedule_not_attached'])
  assert.deepEqual(reasons['covenant debt_service_cover definition_reference'], ['facilities.schedule_not_attached'])
})

test('Arabic amendment letter settles temporary covenant relief, margin/maturity changes, and flags contradictions', () => {
  const relief = arDoc('ar-letter-1', `خطاب تعديل المؤرخ في 2 سبتمبر 2025.
بالإشارة إلى اتفاقية التسهيلات المؤرخة في 14 مارس 2025، يُرفع الحد الأقصى لنسبة الرافعة المالية في البند 5(أ) من 3.50:1 إلى 4.00:1 اعتباراً من 31 ديسمبر 2025 لتواريخ الاختبار في 31 ديسمبر 2025 و 31 مارس 2026 فقط.`)

  assert.equal(suggestDocumentKinds(rules, permitted, relief)[0]?.kind, 'amendment_letter')
  const proposal = propose(relief, 'amendment_letter')
  const { settled, reviews } = answers(proposal)
  assert.deepEqual(proposal.rejected, [])
  assertAllQuotesVerified(relief, proposal)

  assert.deepEqual(settled, {
    'amendment letter letter_date': '2025-09-02',
    'amendment letter clauses': ['5(أ)'],
    'amendment letter effective_date': '2025-12-31',
    'amendment letter test_dates': ['2025-12-31', '2026-03-31'],
    'amendment letter end_date': '2026-03-31',
    'covenant_limit leverage threshold': '4.00',
    'covenant_limit leverage clause': '5(أ)',
    'covenant_limit leverage covenant': 'clause 5(أ)',
    'covenant_limit leverage overrides': 'clause 5(أ)',
    'covenant_limit leverage effective_date': '2025-12-31',
    'covenant_limit leverage test_dates': ['2025-12-31', '2026-03-31'],
    'covenant_limit leverage end_date': '2026-03-31',
  })
  assert.deepEqual(reviews, { 'amendment letter agreement': 'missing' })

  // Contradiction check beside a saved agreement: wrong clause and letter dated before agreement
  const saved: KnownRecord[] = [
    { object: 'object:facilities.agreement', values: { agreement_date: '2025-06-01' } },
    { object: 'object:facilities.covenant', values: { metric: 'leverage', clause: '5(أ)' } },
    { object: 'object:facilities.covenant', values: { metric: 'debt_service_cover', clause: '5(ب)' } },
  ]
  const wrongClauseAndEarly = arDoc('ar-letter-2', `خطاب تعديل المؤرخ في 10 مايو 2025.
اعتباراً من 30 سبتمبر 2025، يُرفع الحد الأقصى لنسبة الرافعة المالية في البند 5(ب) إلى 4.25:1.`)
  const checked = propose(wrongClauseAndEarly, 'amendment_letter', saved)
  const checkAnswers = answers(checked)
  assert.equal(checkAnswers.settled['covenant_limit leverage threshold'], undefined)
  assert.deepEqual(checkAnswers.reasons['covenant_limit leverage threshold'], ['facilities.clause_of_another_covenant'])
  assert.deepEqual(checkAnswers.reasons['amendment letter letter_date'], ['facilities.letter_before_agreement'])
})
