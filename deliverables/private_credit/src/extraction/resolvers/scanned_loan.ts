/**
 * A scanned Arabic loan may grant a single amount without naming a tranche. Only an explicit grant
 * introduces that loan. Its name and type remain questions. An interest percentage is never a margin.
 * @module
 */
import { asciiDigits, defineResolver, parseMoney, type Candidate, type DocumentText } from '@a27/document-extraction'
import { AGREEMENT, fields, link, object, pageSpan, property, record, unread, value } from '#extraction/records'

const GRANT = /(?<!\p{L})قرض(?:اً|ًا|ا)?\s+(?:يوازي|بمبلغ|مقداره|قيمته)\s+[^\n؛]{1,140}/gu
const INTEREST = /(?:فائدة|فائده|الفائدة)\s+[^\n؛\d]{0,30}?(?:بواقع|بنسبة|بمعدل)\s*[^\d\n؛]{0,35}\d+(?:\.\d+)?[%٪()]*|\bfixed interest rate (?:of|is)\s+\d+(?:\.\d+)?%/giu

/** A law authorizing an agreement can precede its text. Read a grant only from the agreement itself. */
function agreementPages(document: DocumentText) {
  const start = document.pages.find(page => /المقترض/.test(page.text) && /[اإ]تفاقية/.test(page.text))
    ?? document.pages.find(page => /^\s*[اإ]تفاقية\s+قرض/m.test(page.text))
  return start ? document.pages.filter(page => page.origin === 'ocr' && page.number >= start.number) : []
}

/** A cover may be illegible. An agreement that grants a loan is still recognizable. */
export function hasScannedLoan(document: DocumentText) {
  return agreementPages(document).some(page => [...page.text.matchAll(GRANT)].some(grant => parseMoney(grant[0]).ok))
}

export const scannedLoan = defineResolver({
  key: 'facilities.scanned_loan', version: 1,
  targets: [...fields('facility', ['commitment_amount', 'currency'], ['agreement']), object('pricing_term')],
  run(candidates, _, { document, documentKind }) {
    if (documentKind !== 'facility_agreement') return {}
    const named = candidates.some(row => row.target === property('facility', 'facility_name'))
    const add: Candidate[] = []
    const pages = document.language === 'ar' ? agreementPages(document) : document.pages
    for (const page of pages) {
      if (page.origin !== 'ocr') continue
      const text = asciiDigits(page.text)
      for (const match of text.matchAll(INTEREST)) {
        add.push(unread(AGREEMENT, 'pricing_term', pageSpan(page, match.index, match.index + match[0].length), 'facilities.interest_rate'))
      }
      if (named) continue
      for (const grant of text.matchAll(GRANT)) {
        const money = parseMoney(grant[0])
        if (!money.ok) continue
        const { start, end, value: { amount, currency } } = money.value
        const span = pageSpan(page, grant.index + start, grant.index + end)
        const loan = record('facility', 'loan')
        add.push(value(loan, 'commitment_amount', amount, span), value(loan, 'currency', currency, span),
          link(loan, 'agreement', AGREEMENT, pageSpan(page, grant.index, grant.index + grant[0].length)))
      }
    }
    return { add }
  },
})
