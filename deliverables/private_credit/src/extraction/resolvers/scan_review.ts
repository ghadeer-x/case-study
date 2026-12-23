/**
 * A strong match to a scanned clause does not confirm its figures. Keep the reading and ask a person.
 * OCR percentages describe the source. A finding's confidence still describes the extraction rule.
 * @module
 */
import { asciiDigits, defineResolver, plainDecimal, type Candidate, type PageText, type Span } from '@a27/document-extraction'
import { fields, object } from '#extraction/records'

const critical = new Set([
  object('pricing_term'),
  ...fields('agreement', ['agreement_date']),
  ...fields('facility', ['commitment_amount', 'currency', 'benchmark', 'maturity_date', 'utilisation_date',
    'maturity_definition', 'utilisation_definition', 'repayment_profile']),
  ...fields('pricing_term', ['margin_bps', 'benchmark', 'rate_type']),
  ...fields('margin_step', ['margin_bps', 'condition']),
  ...fields('covenant', ['metric', 'operator', 'frequency', 'basis']),
  ...fields('covenant_limit', ['threshold', 'currency', 'effective_date', 'end_date', 'test_dates']),
  ...fields('amendment', ['letter_date', 'effective_date', 'end_date', 'test_dates']),
  ...fields('term_change', ['changed_term', 'commitment_amount', 'currency', 'margin_bps', 'maturity_date', 'effective_date', 'end_date']),
])

/** Equivalent digit scripts and direction marks do not constitute a disagreement. */
function reading(text: string, target: string) {
  const normalized = asciiDigits(text).replace(/٪/g, '%').replace(/[\s\p{Bidi_Control}]/gu, '')
  // Amount and currency share a citation. Disagreement over digits alone does not dispute the currency.
  if (target.endsWith('.currency')) return normalized.replace(/[^\p{L}\p{Sc}]/gu, '')
  // A single parenthesis may move across a number on a bidirectional line. A pair can mean a negative.
  const single = normalized.startsWith('(') !== normalized.endsWith(')')
  const positive = single ? normalized.replace(/^\(|\)$/g, '') : normalized
  return plainDecimal(positive) ?? normalized
}

function disagrees(page: PageText, span: Span, target: string) {
  return page.ocr?.some(({ start, end, retry }) => retry && start < span.end && end > span.start &&
    reading(page.text.slice(start, end), target) !== reading(retry.text, target))
}

export const scanReview = defineResolver({
  key: 'facilities.scan_review', version: 1, targets: [...critical],
  run(candidates, _, { document }) {
    const scanned = new Map(document.pages.filter(page => page.origin === 'ocr').map(page => [page.number, page]))
    const add: Candidate[] = []
    for (const row of candidates) {
      if (row.kind === 'link' || !row.evidence || !critical.has(row.target)) continue
      const { record, target, evidence } = row
      const page = scanned.get(evidence.page)
      if (!page) continue
      const conflict = disagrees(page, evidence, target)
      if (row.kind === 'gap' && !conflict) continue
      add.push({ kind: 'gap', record, target, gap: conflict ? 'conflict' : 'uncertain',
        reason: conflict ? 'facilities.scan_disagreement' : 'facilities.scan_review' })
    }
    return { add }
  },
})
