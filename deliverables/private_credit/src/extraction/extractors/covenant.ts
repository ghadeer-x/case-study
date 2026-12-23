/**
 * Financial covenants: metric, operator, test frequency and basis, with the base limit each one sets.
 *
 * Rules:
 * - Only clauses under a covenants heading are read, and only obligations ("shall not exceed") count. The Najd
 *   step-down's "Leverage below 2.5:1" is a pricing condition, not a covenant. (lexicon_en.ts)
 * - A limit on an amount, such as net worth, is money with its currency. Every other limit is a ratio. (domain/contract.ts)
 * - Frequency and basis may be stated once in the lead-in for every lettered covenant below it. What the lead-in says for
 *   an exception, "(except paragraph (c), tested at each quarter-end)", holds for that covenant alone.
 * - An amount tested at a date, with no period named, is measured at that point in time. That basis is worked out.
 * - A metric found only through a candidate phrase, or with an OCR allowance, goes to review.
 * - A covenant that names a measure and gives no figure keeps the covenant and asks a person for its limit.
 * - A lettered part under that heading that gives no covenant is shown to a person, never dropped.
 * - "Leverage has the meaning given in Schedule 4" keeps the reference. A person is asked for a schedule that is not included.
 * - The base limit's start date comes from the agreement date, set by the base_limit_dates resolver.
 * @module
 */
import {
  defineExtractor, type Candidate, type Clause, type ExtractorInput, type Lexicon, matchTerms, parseMoney, parseRatio, type TermMatch,
} from '@a27/document-extraction'
import { isAmountMetric } from '#domain/contract'
import { AGREEMENT, attachment, cite, derived, fields, headingOf, link, object, record, scope, unread, value } from '#extraction/records'

const BASIS = /(?:\bon\s+(?:a|an)\s+([^:;.,()]{3,60}?\bbasis)\b|على\s+أساس\s+([^:;.,؛،()]{3,60}?)(?=\s*[:.;،؛()]|\s+(?:في\s+نهاية|كل\s+|اعتباراً|اعتبارا)|$))/i
/** "at each quarter-end" or "في نهاية كل ربع سنة": a day, not a period. */
const AT_DATE = /(?:\bat\s+(?:each|every|the\s+end\s+of\s+(?:each|every))\s+(?:(?:financial\s+)?(?:quarter|half[- ]year|year)|month)(?:[- ]end)?\b|في\s+نهاية\s+كل\s+(?:ربع\s+سنة|نصف\s+سنة|سنة(?:\s+مالية)?|عام|شهر))/i
/** "(except paragraph (c), tested at each quarter-end)" or "(باستثناء الفقرة (ج)، تختبر في نهاية كل ربع سنة)". */
const EXCEPTION = /\(\s*(?:(?:except|other\s+than|save)\s+(?:for\s+)?(?:sub-?)?(?:paragraph|clause)s?|باستثناء|عدا|فيما\s+عدا)\s+(?:(?:الفقرة|الفقرات|البند|البنود)\s+)?((?:\([a-zأابجدهو]+\)[\s,،]*(?:and\s+|or\s+|و\s*|أو\s+)?)+)([^()]*)\)/gi

const partOf = (clause: Clause) => /\(([a-zأابجدهو]+)\)$/.exec(clause.id)?.[1]
/** The text with everything outside one passage blank, so its offsets stay the clause's own. */
const only = (text: string, start: number, end: number) => ' '.repeat(start) + text.slice(start, end)
const without = (text: string, start: number, end: number) => text.slice(0, start) + ' '.repeat(end - start) + text.slice(end)

/** What the lead-in says about one of its lettered parts. */
function leadIn(parent: Clause, part: string | undefined) {
  let text = parent.text
  for (const exception of parent.text.matchAll(EXCEPTION)) {
    const start = exception.index, end = start + exception[0].length
    const parts = [...exception[1].matchAll(/\(([a-zأابجدهو]+)\)/g)].map(match => match[1])
    if (part && parts.includes(part)) return only(parent.text, end - 1 - exception[2].length, end - 1)
    text = without(text, start, end)
  }
  return text
}

/** Frequency and basis from the clause itself, else from its parent's lead-in. */
function testing(clause: Clause, parent: Clause | undefined, lexicon: Lexicon) {
  for (const [source, text] of [[clause, clause.text], ...(parent ? [[parent, leadIn(parent, partOf(clause))] as const] : [])] as const) {
    const [frequency] = matchTerms(text, lexicon, 'test_frequency')
    const basis = BASIS.exec(text), day = AT_DATE.exec(text)
    if (frequency || basis || day) return { source, frequency, basis, day }
  }
}

const QUOTED = String.raw`["“«][^"”»]{1,60}["”»]`
/** `"Leverage" and "Debt Service Cover Ratio" have the meanings given in Schedule 4`, up to the end of the sentence. */
const DEFINED = new RegExp(
  String.raw`(${QUOTED}(?:(?:\s*[,،]\s*(?:and\s+|و\s*)?|\s+and\s+|\s+و\s*)${QUOTED})*)\s+(?:(?:has|have|shall\s+have)\s+the\s+(?:same\s+)?meanings?\b|(?:لها|له|تحمل|يحمل)\s+(?:ذات\s+|نفس\s+)?المعان?ي\s+(?:الواردة|المحددة|المبينة|المذكورة))([^.;؛]*)`,
  'gi',
)

/** Where each measure is defined, when the clause sends the reader to an attachment. */
function definitions(clause: Clause, input: ExtractorInput): Candidate[] {
  return [...clause.text.matchAll(DEFINED)].flatMap(sentence => {
    const end = sentence.index + sentence[0].length
    return matchTerms(sentence[1], input.lexicon, 'covenant_metric').filter(metric => metric.exact && !metric.candidate)
      .flatMap(metric => attachment(record('covenant', metric.value), 'definition_reference', clause, end - sentence[2].length, end, input))
  })
}

/** The figure right after the comparison (or after the metric in Arabic V-S-O order): money for an amount, a ratio for anything else. */
function limitAfter({ text }: Clause, metric: TermMatch, afterEnd: number) {
  const near = <T,>(found: { ok: true; value: { value: T; start: number; end: number } } | { ok: false }) =>
    found.ok && found.value.start - afterEnd <= 16 ? found.value : undefined
  if (!isAmountMetric(metric.value)) {
    const ratio = near(parseRatio(text, afterEnd))
    return ratio && { ...ratio, value: { amount: ratio.value, currency: undefined } }
  }
  return near(parseMoney(text, afterEnd))
}

export const covenant = defineExtractor({
  key: 'facilities.covenant', version: 3, documents: ['facility_agreement'],
  targets: [...fields('covenant', ['metric', 'operator', 'frequency', 'basis', 'clause', 'definition_reference'], ['agreement', 'facility']),
    ...fields('covenant_limit', ['threshold', 'currency'], ['covenant']),
    object('covenant'), object('covenant_limit')],
  run(clause, input) {
    const parent = clause.parent ? input.clause(clause.parent) : undefined
    const heading = headingOf(clause, parent)
    if (!heading || !matchTerms(heading, input.lexicon, 'covenant_section').length) return []
    const found = definitions(clause, input)
    const operators = matchTerms(clause.text, input.lexicon, 'comparison'), metrics = matchTerms(clause.text, input.lexicon, 'covenant_metric')
    const written = clause.number ? /^(?:\([a-zأابجدهو]+\)|[أابجدهو][-–—]|[\d\u0660-\u0669.]*[\d\u0660-\u0669])/.exec(clause.text) : null

    /** The covenant itself, apart from its limit. */
    const promise = (metric: TermMatch, end: number, confidence: number) => {
      const owner = record('covenant', metric.value), span = cite(clause, metric.start, end)
      found.push(value(owner, 'metric', metric.value, cite(clause, metric.start, metric.end), confidence), link(owner, 'agreement', AGREEMENT, span))
      if (written) found.push(value(owner, 'clause', clause.number!, cite(clause, 0, written[0].length)))
      const tranche = scope(clause.text)
      if (tranche) found.push(link(owner, 'facility', record('facility', tranche), span))
      const tested = testing(clause, parent, input.lexicon)
      if (tested?.frequency) {
        found.push(value(owner, 'frequency', tested.frequency.value,
          cite(tested.source, tested.frequency.start, tested.frequency.end), tested.frequency.exact ? 0.96 : 0.6))
      }
      if (tested?.basis) {
        const phrase = tested.basis[1] ?? tested.basis[2]
        const start = tested.basis.index + tested.basis[0].indexOf(phrase)
        found.push(value(owner, 'basis', phrase.replace(/\s+/g, ' '),
          cite(tested.source, start, start + phrase.length)))
      } else if (tested?.day && isAmountMetric(metric.value)) {
        const { index: start, 0: day } = tested.day
        found.push(derived(owner, 'basis', { value: 'point in time', evidence: cite(tested.source, start, start + day.length), confidence: 0.92 }))
      }
      return { owner, span }
    }

    let stated = 0
    for (const metric of metrics) {
      const afterOp = operators.find(match => match.start >= metric.end && match.start - metric.end < 40)
      const beforeOp = !afterOp ? operators.filter(match => match.end <= metric.start && metric.start - match.end < 20).at(-1) : undefined
      const operator = afterOp ?? beforeOp
      const threshold = operator && limitAfter(clause, metric, afterOp ? afterOp.end : metric.end)
      if (!operator || !threshold) continue
      stated++
      const confidence = metric.exact && !metric.candidate && operator.exact ? 0.96 : 0.6
      const { owner, span } = promise(metric, threshold.end, confidence), limit = record('covenant_limit', metric.value)
      const figure = cite(clause, threshold.start, threshold.end)
      found.push(value(owner, 'operator', operator.value, cite(clause, operator.start, operator.end), confidence),
        value(limit, 'threshold', threshold.value.amount, figure, confidence),
        ...(threshold.value.currency ? [value(limit, 'currency', threshold.value.currency, figure, confidence)] : []),
        link(limit, 'covenant', owner, span))
    }
    if (stated || !written) return found

    const measures = new Set(metrics.map(metric => metric.value)), [metric] = metrics
    if (measures.size === 1 && !/[\d\u0660-\u0669]/.test(clause.text.slice(written[0].length))) {
      const { owner } = promise(metric, clause.text.length, metric.exact && !metric.candidate ? 0.96 : 0.6)
      found.push(unread(owner, 'covenant_limit', clause.span, 'facilities.threshold_not_stated'))
    } else if (!found.length) found.push(unread(AGREEMENT, 'covenant', clause.span, 'facilities.covenant_not_read'))
    return found
  },
})
