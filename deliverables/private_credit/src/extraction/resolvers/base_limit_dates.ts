/**
 * A covenant limit in the agreement applies from the agreement date. Give each one that start date, marked as worked out
 * and citing the passage the agreement date came from, or leave it for review when the agreement date was not found.
 *
 * Rules:
 * - Reuse an existing citation; never create a new quote. (contracts/resolver.ts)
 * - Only limits no amendment brings. A limit from a letter carries its own dates.
 * @module
 */
import { defineResolver } from '@a27/document-extraction'
import { derived, gap, property, record, relationship, statedValues } from '#extraction/records'

const START = property('covenant_limit', 'effective_date'), LETTER_OF = relationship('covenant_limit', 'amendment')

export const baseLimitDates = defineResolver({
  key: 'facilities.base_limit_dates', version: 2, targets: [START],
  run(candidates) {
    const [signed] = statedValues(candidates, property('agreement', 'agreement_date'))
    const limits = candidates.filter(row => row.record.object === 'object:facilities.covenant_limit')
    const settled = new Set(limits.filter(row => row.target === LETTER_OF || row.target === START).map(row => row.record.key))
    const undated = [...new Set(limits.map(row => row.record.key))].filter(key => !settled.has(key)).map(key => record('covenant_limit', key))
    return { add: undated.map(limit => signed ? derived(limit, 'effective_date', signed) : gap(limit, 'effective_date', 'missing')) }
  },
})
