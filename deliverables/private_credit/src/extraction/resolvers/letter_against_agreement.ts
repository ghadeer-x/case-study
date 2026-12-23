/**
 * Compare an amendment letter with the saved agreement a person says it changes.
 *
 * Rules:
 * - The contract decides what contradicts it. This rule only asks, and cites the passage. (domain/contract.ts)
 * - A limit whose covenant the letter does not name proves nothing either.
 * - Nothing from the agreement is proposed as a term of the letter. (contracts/known_record.ts)
 * @module
 */
import { defineResolver } from '@a27/document-extraction'
import { citesAnotherCovenant, letterPredates } from '#domain/contract'
import { gap, LETTER, property, record, statedValues, UNNAMED } from '#extraction/records'

export const letterAgainstAgreement = defineResolver({
  key: 'facilities.letter_against_agreement', version: 2,
  targets: [property('covenant_limit', 'threshold'), property('amendment', 'letter_date')],
  run(candidates, known) {
    const covenants = known.filter(row => row.object === 'object:facilities.covenant').map(({ values: { metric, clause } }) =>
      ({ metric: String(metric), clause: typeof clause === 'string' ? clause : null }))
    const signed = known.find(row => row.object === 'object:facilities.agreement')?.values.agreement_date
    // A limit is keyed by the metric of its covenant. (extractors/amendment.ts)
    const misplaced = statedValues(candidates, property('covenant_limit', 'clause')).filter(({ value, record: { key } }) =>
      key !== UNNAMED && citesAnotherCovenant([String(value)], { metric: key }, covenants))
    const early = statedValues(candidates, property('amendment', 'letter_date')).find(row => letterPredates(row.value, signed))
    return { add: [
      ...misplaced.map(row => gap(record('covenant_limit', row.record.key), 'threshold', 'conflict', row.evidence, 'facilities.clause_of_another_covenant')),
      ...(early ? [gap(LETTER, 'letter_date', 'conflict', early.evidence, 'facilities.letter_before_agreement')] : []),
    ] }
  },
})
