/**
 * A facility's terms are typed only while its agreement is in review. A released facility only moves through its
 * lifecycle: cancelled, matured or repaid.
 * @module
 */
import type { Change, Rule } from '@a27/ontology-sdk/rules'
import { suite } from '@a27/ontology-sdk/suite'

const { cancel_facility, mature_facility, mark_facility_repaid } = suite.facilities.facility.actions
const lifecycle: ReadonlySet<string> = new Set([cancel_facility.action, mature_facility.action, mark_facility_repaid.action])

export const termsInReview: Rule<Change<'facilities.facility'>> = {
  key: 'terms_in_review',
  words: null,
  holds: ({ proposed, scope: { view, action } }) =>
    lifecycle.has(action) || view.one('facilities.agreement', proposed.links.agreement)?.state === 'in_review',
}
