/**
 * Assessing a covenant test, then clearing or reviewing its result.
 * Rules:
 * The outcome is calculated from the certified ratio and the limit in force on the test date.
 * Only a final, compliant result can be cleared. A breach needs a reviewer.
 * When the terms change, the result is worked out again from the same ratio. A test that breached once still needs a reviewer.
 * @module
 */
import { suite } from '@a27/ontology-sdk/suite'
import { definePolicy } from '#policies/policy'

export type AssessedTest = Readonly<{ provisional?: unknown; outcome?: unknown; breached_before?: unknown }>

const { object, actions } = suite.covenant_monitoring.covenant_test
const finalTerms = {
  key: 'final_terms', label: { en: 'The terms are final', ar: 'الشروط نهائية' },
  refusal: { en: 'Finalize the test first', ar: 'اعتمد نتيجة الاختبار أولاً' },
  passes: ({ provisional }: AssessedTest) => provisional === false,
}

/** A partial set of limits could hide the governing amendment. */
const limitReads = {
  'facilities.agreement': ['agreement_date', 'document_revision', 'state'],
  'facilities.covenant': ['agreement', 'facility', 'metric', 'operator', 'basis', 'frequency'],
  'facilities.covenant_limit': ['covenant', 'threshold', 'currency', 'effective_date', 'end_date', 'test_dates', 'amendment', 'overrides'],
  'facilities.amendment': ['agreement', 'document_revision', 'effective_date', 'end_date', 'test_dates'],
  'facilities.term_evidence': ['agreement', 'amendment', 'field', 'value', 'confidence', 'quote', 'document_revision', 'page',
    'start_offset', 'end_offset'],
  'facilities.review_item': ['agreement', 'evidence', 'field', 'state', 'decision', 'decided_value', 'reviewer'],
}

export const finalizeTest = definePolicy<AssessedTest>({
  key: 'monitoring.finalize_test', version: 1, action: actions.finalize_test,
  requires: [],
  calculates: { en: 'Covenant assessment', ar: 'تقييم الالتزام بالتعهد' },
  reads: limitReads,
})

export const refinalizeTest = definePolicy<AssessedTest>({
  key: 'monitoring.refinalize_test', version: 1, action: actions.refinalize_test,
  requires: [],
  calculates: { en: 'Covenant assessment against changed terms', ar: 'تقييم الالتزام بالتعهد وفق الشروط المعدّلة' },
  reads: { ...limitReads, [object]: ['provisional', 'outcome', 'observed_ratio', 'locator', 'breached_before'] },
})

export const clearTest = definePolicy<AssessedTest>({
  key: 'monitoring.clear_test', version: 1, action: actions.clear_test,
  requires: [finalTerms, {
    key: 'within_limit', label: { en: 'The ratio meets the agreed limit', ar: 'النسبة ضمن الحد المتفق عليه' },
    refusal: { en: 'The ratio breaches the agreed limit. A reviewer has to record it', ar: 'النسبة تخالف الحد المتفق عليه. يجب أن يسجّلها مراجع' },
    passes: ({ outcome }) => outcome === 'compliant',
  }, {
    key: 'never_breached', label: { en: 'No earlier result breached the limit', ar: 'لم تخالف أي نتيجة سابقة الحدّ' },
    refusal: {
      en: 'An earlier result breached the limit. A reviewer has to confirm the new one',
      ar: 'خالفت نتيجة سابقة الحدّ. يجب أن يؤكد مراجع النتيجة الجديدة',
    },
    passes: ({ breached_before }) => breached_before !== true,
  }],
  reads: { ...limitReads, [object]: ['provisional', 'outcome', 'breached_before'] },
})

export const reviewTest = definePolicy<AssessedTest>({
  key: 'monitoring.review_test', version: 1, action: actions.record_review,
  requires: [finalTerms],
  reads: { ...limitReads, [object]: ['provisional', 'outcome'] },
})
