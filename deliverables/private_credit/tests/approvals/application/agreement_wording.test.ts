/**
 * The ways agreements state the same term: in a clause, in a table, once for every facility or once for each.
 * Every example is written for this test. None is taken from an evaluation document.
 * @module
 */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { installed } from '#tests/approvals/application/installed'
import { ExtractionRegistry, type Proposal, proposeTerms, registerContexts } from '@a27/document-extraction'
import { facilitiesContext } from '#extraction/facilities_context'

const rules = new ExtractionRegistry()
if (!registerContexts(rules, [facilitiesContext]).ok) throw Error('Fixture failure: built-in contexts')
const permitted = installed(['facilities'])
const short = (name: string) => name.replace(/^\w+:facilities\./, '')

/** What was read for the given kinds of record, and what a person is asked about them, with the reason. */
function read(proposal: Proposal, objects: readonly string[]) {
  const about = (name: string) => objects.includes(short(name).split('.')[0])
  return {
    records: Object.fromEntries(proposal.records.filter(row => about(row.record.object)).map(row => [short(row.record.object) + ' ' + row.record.key,
      Object.fromEntries(row.values.map(item => [short(item.target).split('.')[1], item.derived ? item.value + ' (worked out)' : item.value]))])),
    asked: proposal.reviews.filter(row => (about(row.record.object) || about(row.target)) && (row.reasons.length || row.findings.length || row.target.endsWith('.benchmark')))
      .map(row => [row.record.key, short(row.target), row.gap, ...row.reasons, ...row.findings.map(item => item.value)].join(' | ')),
    rejected: proposal.rejected,
  }
}
const propose = (text: string, kind = 'facility_agreement') =>
  proposeTerms(rules, permitted, { revision: 'wording-1', language: 'en', pages: [{ number: 1, origin: 'native', text }] }, kind)
const table = (objects: readonly string[], cases: Readonly<Record<string, string>>) =>
  Object.fromEntries(Object.entries(cases).map(([name, text]) => [name, read(propose('FACILITY AGREEMENT dated 1 June 2025.\n' + text), objects)]))

test('a facility table gives each facility, and one that disagrees with its clause is a question', () => {
  // Given rows with a known type, an unknown type, no currency, a repeated amount, drawn amounts and a wrapped sentence
  Approval.verify(import.meta.url, 'facility_tables', table(['facility'], {
    rows: '1. Facilities\nTranche Type Commitment\nFacility A Bridge Loan SAR 9,000,000\nFacility B Capex Facility SAR 8,000,000 (SAR 8 Million)\nFacility C Term Loan 7,000,000',
    disagrees: '1. Facilities\nTranche Type Commitment\nFacility B Term Loan SAR 8,000,000\n1.1 Facility B: a revolving credit facility of SAR 8,500,000.',
    drawn: '9. Position\nFacility Drawn Amount\nFacility A SAR 9,000,000',
    sentence: '9. Fees\nA fee is payable on the undrawn part of\nFacility A at the rate agreed for amounts of SAR 9,000,000',
    revolvingMurabaha: '1. Facilities\n(a) Facility A: a commodity murabaha facility of SAR 6,000,000. (b) Facility B: a revolving murabaha facility of SAR 7,000,000.',
  }))
})

test('a pricing table gives a margin for each level, and one no rule can read is shown to a person', () => {
  // Given a row that wraps, a level that repeats the stated margin, and rates without a unit
  Approval.verify(import.meta.url, 'pricing_tables', table(['pricing_term', 'margin_step'], {
    wrapped: '3. Interest\nInterest accrues at 3-month SAIBOR plus the Margin. The Margin is 3.00%, adjusted as below:\nInterest Cover Ratio Margin (% p.a.)\nBelow 2.00:1 3.00%\nGreater than or equal to 2.00:1 and less\nthan 3.00:1 2.80%\nGreater than or equal to 3.00:1 2.50%\nThe Margin is reset quarterly.',
    noUnit: '3. Interest\nInterest accrues at 3-month SAIBOR plus the Margin. The Margin is 3.00%.\nLeverage Applicable Margin (% p.a.)\nBelow 2.00:1 2.50\nBelow 1.00:1 2.00',
    partlyRead: '3. Interest\nInterest accrues at 3-month SAIBOR plus the Margin. The Margin is 3.00%.\nLeverage Applicable Margin (% p.a.)\nBelow 2.00:1 2.50%\nBelow investment grade 2.00%',
  }))
})

test('a benchmark belongs to the facility the words give it to, and the margin stays shared', () => {
  // Given the facility named after its benchmark, before it, for both at once, and for two of three facilities
  const facilities = '1. Facilities\n(a) Facility A: a term loan of SAR 5,000,000. (b) Facility B: a term loan of SAR 6,000,000. (c) Facility C: a term loan of SAR 7,000,000.\n'
  Approval.verify(import.meta.url, 'benchmarks', table(['pricing_term', 'facility'], {
    before: '3. Interest\nInterest accrues, for Facility A, at 3-month SOFR and, for Facility B, at 6-month SAIBOR, in each case plus the Margin. The Margin is 2.00%.',
    unclear: '3. Interest\nInterest accrues at 3-month SOFR or 6-month SAIBOR for Facility A and Facility B. The Margin is 2.00%.',
    oneWithout: facilities + '3. Interest\nInterest accrues at 3-month SOFR (Facility A) and 6-month SAIBOR (Facility B). The Margin is 2.00%.',
    none: '3. Profit Rate\nProfit accrues at the Margin. The Margin is 2.00% for each Interest Period.',
    bothKinds: '3. Interest and Profit\nInterest accrues on Facility A and profit accrues on Facility B at 3-month SAIBOR plus 2.00%.',
  }))
})

test('a limit on an amount is money, and an exception in the lead-in holds for its own covenant', () => {
  Approval.verify(import.meta.url, 'amounts', {
    // Given one lead-in with an exception for two parts, an amount without a currency, and definitions in an attachment
    ...table(['covenant', 'covenant_limit'], {
      exception: '5. Financial Covenants\nTested annually on a consolidated basis (except paragraphs (b) and (c), tested at each quarter-end): (a) Leverage shall not exceed 3.00:1; (b) Tangible Net Worth must be at least USD 5 million; (c) Liquidity shall not be less than 20,000,000.\n"Leverage" has the meaning given to it in Annex B.\nAnnex B - Definitions\nLeverage means debt over earnings.',
    }),
    // And a letter that raises an amount, and one that gives a ratio for an amount
    letter: read(propose('AMENDMENT LETTER dated 2 September 2025.\n1. Amendments\n(a) With effect from 31 December 2025, the Minimum Tangible Net Worth in clause 5(c) is increased from SAR 150,000,000 to SAR 175,000,000.\n(b) The Minimum Liquidity in clause 5(d) is set at 2.5:1.', 'amendment_letter'), ['covenant_limit']),
  })
})

test('a schedule counts as included only where it stands as a heading', () => {
  // Given a schedule that follows, one that is only mentioned on a wrapped line, and one listed in the contents
  const repaid = '4. Repayment\nFacility A is repayable in quarterly instalments as set out in\nSchedule 2'
  Approval.verify(import.meta.url, 'attachments', table(['facility'], {
    included: repaid + '.\nSCHEDULE 2\nRepayment dates', titled: repaid + '.\nSchedule 2 - Repayment dates\n1 June 2026',
    mentioned: repaid + ' and the notice.', contents: 'Contents\nSchedule 2 Repayment dates ........ 14\n' + repaid + '.',
  }))
})

test('a pledge is named after what it covers, and two roles for one party settle neither', () => {
  Approval.verify(import.meta.url, 'pledges_and_parties', {
    ...table(['security'], { pledges: '6. Security\n(a) First-ranking pledge over the shares of X LLC; (b) a pledge over its bank accounts; (c) a pledge over its accounts and shares; (d) a pledge over inventory.' }),
    parties: read(propose('FACILITY AGREEMENT dated 1 June 2025 between Rimal LLC (the "Customer" / "Borrower") and Dana Bank (the "Lender" or the "Borrower").'), ['agreement', 'agreement_party']),
    syndicated: read(propose('FACILITY AGREEMENT dated 1 June 2025 between Rimal LLC (the "Borrower"), Rimal Holding (the "Guarantor"), Dana Bank (the "Lender" / "Facility Agent" / "Security Trustee") and Gulf Bank (the "Lender").'), ['agreement_party']),
  })
})
