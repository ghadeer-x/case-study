/** Split real agreement text into numbered clauses that quote their pages exactly. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/index'
import { splitClauses } from '#domain/clauses/clause_tree'
import { verifySpan } from '#domain/text/span'
import type { DocumentText } from '#domain/text/document_text'
import { najdAgreement, najdAmendment } from '#tests/fixtures/najd'

const outline = (document: DocumentText) => splitClauses(document).map(clause => {
  // Every clause must quote its page exactly
  assert.ok(verifySpan(document, clause.span).ok, 'Span drift in ' + clause.id)
  return [clause.id, clause.parent ?? null, clause.heading ?? null, clause.text]
})

test('the Najd agreement splits into its numbered clauses and lettered parts', () => {
  // Given the agreement and its letter
  // When each is split into clauses
  // Then 5(a) holds only the leverage limit, its parent keeps the test basis, and the letter stands alone
  Approval.verify(import.meta.url, 'najd', { agreement: outline(najdAgreement), amendment: outline(najdAmendment) })
})

test('a wrapped PDF line continues its paragraph, while a blank line or a heading starts a new one', () => {
  // Given text as a PDF text layer wraps it, including a line that begins with a currency
  const wrapped: DocumentText = { revision: 'wrapped', language: 'en', pages: [{ number: 2, origin: 'ocr', text: [
    'SCHEDULE 2',
    '12.3 Margin. The Margin is',
    'SAR 5,000,000 or 3.25% per annum.',
    '',
    'A paragraph after a blank line.',
    '12.4 (a) First part; and (b) second part.',
  ].join('\n') }] }
  // When it is split
  // Then the wrapped line stays in 12.3, and 12.4 keeps both parts
  Approval.verify(import.meta.url, 'wrapped', outline(wrapped))
})

test('a title on its own line is a heading, and a sentence or a date cut by the page width is not', () => {
  // Given titles as a PDF sets them, beside lines that only look like titles
  const titled: DocumentText = { revision: 'titled', language: 'en', pages: [{ number: 1, origin: 'native', text: [
    '1. Amendments Effective 1 July 2025',
    '(a) Clause 3 (Interest): The initial Margin is reduced from 3.75% per annum to 3.50% per annum.',
    '4. Repayment & Maturity',
    'Facility A matures forty-eight (48) months after the Utilisation Date.',
    '7. Governing law',
    'The laws of the Kingdom of Saudi Arabia.',
    '8. Costs incurred by the',
    'Lender are paid by the Borrower.',
    '9. The Margin is fixed',
    'The Borrower accepts it.',
    '10. Notices given under this Agreement and every Finance Document signed with it by an',
    'Obligor are in writing.',
    '11. Maturity. The Final Maturity Date is extended by twelve (12) months to',
    '1 February 2030 (60 months after the Utilisation Date).',
  ].join('\n') }] }
  // When it is split
  const clauses = splitClauses(titled).filter(clause => !clause.parent)
  // Then only the titles are headings, a date starts no clause, and the text of each clause starts after its title
  Approval.verify(import.meta.url, 'titled', clauses.map(clause =>
    [clause.id, clause.heading ?? null, clause.text.slice(clause.bodyStart ?? 0)]))
})
