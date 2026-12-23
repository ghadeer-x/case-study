/** A new margin, committed amount or maturity date, read from the wording letters use. @module */
import { test } from 'node:test'
import { ExtractionRegistry, proposeTerms, registerContexts } from '@a27/document-extraction'
import { facilitiesContext } from '#extraction/facilities_context'
import { installed } from '#tests/approvals/application/installed'
import { Approval } from '#tests/harness/approval'

const rules = new ExtractionRegistry()
const registered = registerContexts(rules, [facilitiesContext])
if (!registered.ok) throw Error(registered.error.code)

/** What one change in a letter that takes effect on 1 July 2026 becomes: its terms, or the question it leaves. */
function read(sentence: string) {
  const text = `AMENDMENT LETTER dated 15 June 2026.\n1. Amendments Effective 1 July 2026\n(a) ${sentence}`
  const proposal = proposeTerms(rules, installed(['facilities']), { revision: 'letter', language: 'en', pages: [{ number: 1, origin: 'native', text }] }, 'amendment_letter')
  const changes = proposal.records.filter(row => row.record.object === 'object:facilities.term_change')
  const terms = changes.map(row => Object.fromEntries(row.values.map(item =>
    [item.target.split('.').at(-1)!, item.derived ? `${item.value} (worked out)` : item.value])))
  const asked = proposal.reviews.filter(row => row.reasons.length).map(row => row.target.split('.').at(-1) + ': ' + row.reasons.join(', '))
  return { ...(terms.length ? { terms } : {}), ...(asked.length ? { asked } : {}), ...(proposal.rejected.length ? { rejected: proposal.rejected } : {}) }
}

test('the new value is the one the wording moves to, with the facility and the days it applies', () => {
  // Given the ways a letter states a new margin, amount or maturity date
  const letters = [
    'Clause 3 (Interest): The Margin is reduced from 3.75% per annum to 3.50% per annum.',
    'Clause 3: the Margin shall be decreased from 3.75% to 3.50%.',
    'Clause 3: the Applicable Margin for Facility B is increased to 325 bps.',
    'Clause 3: The Margin is reduced to 3.00% per annum with effect from 1 October 2026 until 31 March 2027.',
    'Clause 1(a) (Facilities): The commitment under Facility A is increased by USD 15,000,000 to USD 55,000,000.',
    'Clause 1(b): The Commitment under Facility B shall be reduced from SAR 30,000,000 to SAR 20.5 million.',
    'Clause 4: The Final Maturity Date of Facility A is extended by twelve (12) months to 1 February 2030 (60 months after the Utilisation Date).',
    'Clause 4: The Maturity Date of Facility A is brought forward from 1 February 2029 to 1 February 2028.',
    'Clause 3: The Margin for Facility A is reduced to 3.25%. The Margin for Facility B is reduced to 3.75%.\n(b) Clause 4: The Maturity Date of Facility A is extended to 1 March 2030.',
  ]
  // When each is read
  // Then an old value or a difference is never taken for the new one, and a start taken from the letter says so
  Approval.verify(import.meta.url, 'read', Object.fromEntries(letters.map(letter => [letter, read(letter)])))
})

test('a change whose value or period is not plain is shown to a person', () => {
  // Given changes with a condition, no new value, no facility, or another kind of margin
  const letters = [
    'Clause 3: The Margin is reduced to 3.25% per annum if Leverage is below 2.50:1.',
    'Clause 3: The Margin is reduced to 3.25% per annum for the Interest Period ending in September.',
    'Clause 3: With effect from the next Interest Period, the Margin is reduced to 3.25% per annum.',
    'Clause 3: The Margin is increased by 0.25% per annum.',
    'Clause 3: The step-down Margin is reduced to 2.90% per annum.',
    'Clause 3: The Margin is increased to 3% to 4% per annum.',
    'Clause 1: The Commitment is increased to USD 55,000,000.',
    'Clause 1: The Commitments under Facility A and Facility B are increased to USD 55,000,000.',
    'Clause 1: The commitment fee under Facility A is increased to USD 100,000.',
    'Clause 4: The Final Maturity Date of Facility A is extended by twelve (12) months.',
    'Clause 3: The Margin is reduced to 3.25% per annum. The Final Maturity Date of Facility A is extended by one year.\n(b) Clause 5(a): Leverage is increased to 4.00:1.',
    // The last sentence stands outside the lettered change, so it cites no clause
    'Clause 3: The Margin is reduced to 3.25% per annum. The Commitment under Facility A is increased to USD 55,000,000.',
    'Clause 9: The notice address is changed. Each Commitment under the Agreement, as amended by this letter, remains in force.',
  ]
  // When each is read
  // Then nothing uncertain settles, and a change read beside it does not hide it
  Approval.verify(import.meta.url, 'unread', Object.fromEntries(letters.map(letter => [letter, read(letter)])))
})
