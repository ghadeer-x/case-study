/** The fictional Najd facility agreement and its amendment letter, as two single-page documents. @module */
import type { DocumentText } from '#domain/text/document_text'

const page = (revision: string, text: string): DocumentText =>
  ({ revision, language: 'en', pages: [{ number: 1, origin: 'native', text }] })

export const najdAgreement = page('najd-agreement-1', `FACILITY AGREEMENT dated 14 March 2025 between Najd Logistics Holdings LLC (the "Borrower") and Al-Waha Commercial Bank (the "Lender").
1. Facilities. (a) Facility A: a term loan of SAR 75,000,000. (b) Facility B: a revolving credit facility of SAR 25,000,000.
2. Utilisation. Facility A shall be drawn in a single amount on the Utilisation Date, being the date the Lender confirms satisfaction of all conditions precedent.
3. Interest. Interest accrues at 3-month SAIBOR plus the Margin. The Margin is 3.25% per annum, reducing to 3.00% per annum for any Interest Period commencing after delivery of a Compliance Certificate showing Leverage below 2.5:1.
4. Repayment. Facility A matures sixty (60) months after the Utilisation Date and is repayable in quarterly instalments as set out in Schedule 2.
5. Financial Covenants. The Borrower shall ensure that, tested quarterly on a rolling twelve-month basis: (a) Leverage shall not exceed 3.50:1; and (b) Debt Service Cover Ratio shall not be less than 1.25:1. "Leverage" and "Debt Service Cover Ratio" have the meanings given in Schedule 4.
6. Security. First-ranking mortgage over the Property at Plot 14, Second Industrial City, Riyadh, and an assignment of the Borrower's receivables under the Material Contracts.
7. Governing law. The laws of the Kingdom of Saudi Arabia.`)

export const najdAmendment = page('najd-amendment-1', `AMENDMENT LETTER dated 2 September 2025. With effect from the quarter ending 31 December 2025, the maximum Leverage in clause 5(a) is increased to 4.00:1 for the test dates falling on 31 December 2025 and 31 March 2026 only. All other terms remain unchanged.`)
