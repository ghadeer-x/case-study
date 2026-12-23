/**
 * Every named facility needs a utilisation term, a maturity term, a repayment profile and a benchmark for its price. Each
 * one the document does not give becomes a missing term for review, with no value.
 *
 * Rules:
 * - A date or a definition satisfies a utilisation or maturity term. The gap asks for the date. (EVALUATION.md, Najd B)
 * - A price for the whole agreement needs one benchmark, or one for each facility it covers.
 * - A silently omitted field fails review; a gap keeps it visible.
 * @module
 */
import { defineResolver, type Candidate } from '@a27/document-extraction'
import { fields, gap, property, record, relationship } from '#extraction/records'

const TERMS = [
  { ask: 'utilisation_date', satisfied: ['utilisation_date', 'utilisation_definition'] },
  { ask: 'maturity_date', satisfied: ['maturity_date', 'maturity_definition'] },
  { ask: 'repayment_profile', satisfied: ['repayment_profile'] },
] as const

/** Each price without a benchmark of its own, or the facilities it covers that have none while others do. */
function unpriced(candidates: readonly Candidate[], facilities: ReadonlySet<string>): Candidate[] {
  const keys = (target: string) => new Set(candidates.filter(row => row.target === target).map(row => row.record.key))
  const prices = keys(relationship('pricing_term', 'agreement')), given = keys(property('pricing_term', 'benchmark'))
  const own = keys(property('facility', 'benchmark'))
  return [...prices].filter(key => !given.has(key) && !own.has(key)).flatMap(key => {
    const without = [...facilities].filter(name => !own.has(name) && !prices.has(name))
    return key === 'agreement' && own.size ? without.map(name => gap(record('facility', name), 'benchmark', 'missing'))
      : [gap(record('pricing_term', key), 'benchmark', 'missing')]
  })
}

export const absentTerms = defineResolver({
  key: 'facilities.absent_terms', version: 2,
  targets: [...fields('facility', [...TERMS.map(term => term.ask), 'benchmark']), ...fields('pricing_term', ['benchmark'])],
  run(candidates) {
    const terms = candidates.filter(row => row.record.object === 'object:facilities.facility')
    const facilities = new Set(terms.map(row => row.record.key))
    return { add: [...unpriced(candidates, facilities), ...[...facilities].flatMap(key => TERMS
      .filter(term => !term.satisfied.some(field => terms.some(row => row.record.key === key && row.target === property('facility', field))))
      .map(term => gap(record('facility', key), term.ask, 'missing')))] }
  },
})
