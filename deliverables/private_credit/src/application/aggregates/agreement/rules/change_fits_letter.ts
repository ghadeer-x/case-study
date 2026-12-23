/**
 * A term change belongs to a letter, is in its facility's currency, and never ends before it starts.
 * Only code could break it.
 * @module
 */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const changeFitsLetter: Rule<Change<'facilities.term_change'>> = {
  key: 'change_fits_letter',
  words: null,
  holds: ({ proposed: { values, links }, scope: { view } }) => {
    const letter = view.one('facilities.amendment', links.amendment)
    const facility = view.one('facilities.facility', links.facility)
    return !!letter && (values.currency == null || values.currency === facility?.values.currency) &&
      (values.end_date == null || !!values.effective_date && values.end_date >= values.effective_date)
  },
}
