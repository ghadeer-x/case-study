/** Match lexicon wording in agreement text, with OCR and Arabic variations. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import type { Lexicon } from '#domain/contracts/lexicon'
import { matchTerms } from '#domain/lexicon/lexical_matcher'

const lexicon: Lexicon = {
  covenant_metric: {
    leverage: { terms: ['Leverage', 'Leverage Ratio', 'نسبة الرافعة المالية'], candidates: ['Debt to EBITDA'] },
    debt_service_cover: { terms: ['Debt Service Cover Ratio', 'Debt Service Coverage Ratio', 'DSCR'] },
  },
  comparison: {
    lte: { terms: ['shall not exceed', 'must not exceed', 'no greater than', 'maximum'] },
    gte: { terms: ['shall not be less than', 'at least', 'minimum'] },
  },
}
const find = (text: string, group: string) => matchTerms(text, lexicon, group).map(match =>
  ({ value: match.value, quoted: text.slice(match.start, match.end), candidate: match.candidate, exact: match.exact }))

test('the longest phrase wins, a candidate is marked, and OCR slips match inexactly', () => {
  // Given clause text in several wordings
  const cases = {
    najdA: find('(a) Leverage shall not exceed 3.50:1; and', 'covenant_metric'),
    najdB: find('(b) Debt Service Cover Ratio shall not be less than 1.25:1.', 'covenant_metric'),
    longest: find('The Leverage Ratio must not exceed 3.50 to 1.', 'covenant_metric'),
    candidate: find('Net Debt to EBITDA must be below 3.5x', 'covenant_metric'),
    ocrSlip: find('(a) Leverege shall not exceed 3.50:1', 'covenant_metric'),
    shortWordNoAllowance: find('DSCB of 1.25', 'covenant_metric'),
    wrappedLine: find('Debt Service\nCover Ratio shall not be\nless than 1.25:1', 'comparison'),
    operators: find('Leverage shall not exceed 3.50:1 and DSCR shall not be less than 1.25:1', 'comparison'),
    arabicWithDiacritics: find('يجب ألا تتجاوز نِسْبَة الرّافعة المالية ٣٫٥', 'covenant_metric'),
    unknownGroup: find('Leverage', 'benchmark'),
  }
  // Then each match names its canonical value and the exact text it came from
  Approval.verify(import.meta.url, 'matches', cases)
})
