/**
 * Join what a letter says in several places: every clause it changes, and the start date of a limit that gives none.
 *
 * Rules:
 * - Each lettered change cites its own clause. Together they are one list, not a disagreement.
 * - A replacement limit with no date of its own starts when the letter takes effect. That date is worked out, because a
 *   limit keeps its own period.
 * - A changed margin, amount or maturity date with no date of its own follows its letter. It gets no copy of the letter's date.
 * - Reuse an existing citation; never create a new quote. (contracts/resolver.ts)
 * @module
 */
import { defineResolver, type Candidate } from '@a27/document-extraction'
import { derived, LETTER, property, record, relationship, statedValues, value } from '#extraction/records'

const CLAUSES = property('amendment', 'clauses')

/** The limits the letter changes that state no start date of their own. */
function undated(candidates: readonly Candidate[]) {
  const keys = (target: string) => new Set(candidates.filter(row => row.target === target).map(row => row.record.key))
  const dated = keys(property('covenant_limit', 'effective_date'))
  return [...keys(relationship('covenant_limit', 'amendment'))].filter(key => !dated.has(key)).map(key => record('covenant_limit', key))
}

export const letterTerms = defineResolver({
  key: 'facilities.letter_terms', version: 3,
  targets: [CLAUSES, property('covenant_limit', 'effective_date')],
  run(candidates) {
    const cited = statedValues(candidates, CLAUSES), all = [...new Set(cited.flatMap(row => row.value))]
    const [starts] = statedValues(candidates, property('amendment', 'effective_date'))
    return {
      withdraw: cited.length > 1 ? cited : [],
      add: [...(cited.length > 1 ? cited.map(row => value(LETTER, 'clauses', all, row.evidence, row.confidence)) : []),
        ...(starts ? undated(candidates).map(limit => derived(limit, 'effective_date', starts)) : [])],
    }
  },
})
