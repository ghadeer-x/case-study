/**
 * Pricing: interest or profit, the benchmark, the margin in basis points and each margin that replaces it on a condition.
 *
 * Rules:
 * - The margin is the rate stated right after "Margin" ("The Margin is 3.25%") or after the benchmark ("SAIBOR plus
 *   3.25%"). A step-down rate is never the margin.
 * - A step keeps its condition as written. The condition says nothing about whether it has been met.
 *   (vocabulary.ttl, PricingTerm)
 * - A pricing table gives one step for each level. The level that repeats the stated margin is not a step. A table no rule
 *   can read is shown to a person.
 * - Pricing that names exactly one facility belongs to it; otherwise to the whole agreement.
 * - When one clause gives each facility its own benchmark, the benchmark belongs to the facility and the margin stays shared.
 *   A pairing the words do not make clear is left as a disagreement for a person.
 * @module
 */
import { defineExtractor, type Candidate, type Clause, type Lexicon, matchTerms, parseRate, parseRatio, type TermMatch } from '@a27/document-extraction'
import { AGREEMENT, cite, citeTrimmed, derived, fields, link, object, type Owner, record, scope, unread, value } from '#extraction/records'
import { sentenceEnd } from '#extraction/changed_value'

const TENOR = /(?:(?:\d{1,2}|one|three|six|twelve)[\s-](?:month|week)\s+|overnight\s+|term\s+)$/i
const AR_TENOR_AFTER = /^\s+(?:ل(?:مدة\s+)?|لمدة\s+)?(?:[\d\u0660-\u0669]{1,2}\s*(?:أشهر|اشهر|شهور|شهر|أسابيع|اسابيع)|(?:ثلاثة|ثلاثه|ستة|سته|اثني\s+عشر|اثنا\s+عشر)\s+(?:أشهر|اشهر|شهور|شهراً|شهرا)|شهر\s+واحد|ليلة\s+واحدة)/
const NEAR = 12

type Benchmark = Readonly<{ name: string; start: number; end: number; exact: boolean }>

/** Each benchmark with its period, such as "3-month SAIBOR" or "سايبور لمدة 3 أشهر". */
const benchmarksOf = (text: string, lexicon: Lexicon): Benchmark[] => matchTerms(text, lexicon, 'benchmark').map(({ start, end, exact }) => {
  const tenor = TENOR.exec(text.slice(Math.max(0, start - 16), start)), from = tenor ? start - tenor[0].length : start
  const arTenor = AR_TENOR_AFTER.exec(text.slice(end)), to = arTenor ? end + arTenor[0].length : end
  return { name: text.slice(from, to).replace(/\s+/g, ' '), start: from, end: to, exact }
})

/** "3-month Term SOFR (Facility A) and 3-month SAIBOR (Facility B)": which facility each benchmark is for. */
function perFacility(text: string, benchmarks: readonly Benchmark[]): readonly (readonly [string, Benchmark])[] | undefined {
  if (benchmarks.length < 2) return
  const last = benchmarks.length - 1
  const paired = (passages: readonly string[]) => {
    const keys = passages.map(scope)
    return keys.every(key => key !== undefined) && new Set(keys).size === keys.length ? keys as string[] : undefined
  }
  const after = paired(benchmarks.map(({ end }, at) => text.slice(end, at === last ? sentenceEnd(text, end) : benchmarks[at + 1].start)))
  const before = paired(benchmarks.map(({ start }, at) => text.slice(at ? benchmarks[at - 1].end : 0, start)))
  const keys = after && before && after.join() !== before.join() ? undefined : after ?? before
  return keys?.map((key, at) => [key, benchmarks[at]] as const)
}

/** The columns of a pricing table: "Leverage Ratio Applicable Margin (% p.a.)". */
function gridHeader(line: string, lexicon: Lexicon): TermMatch | undefined {
  const [metric] = matchTerms(line, lexicon, 'covenant_metric')
  const margin = metric && matchTerms(line, lexicon, 'margin').find(match => match.start >= metric.end)
  return margin && !line.slice(0, metric.start).trim() && !line.slice(metric.end, margin.start).trim() &&
    /^\s*(?:\([^()]*\))?\s*$/.test(line.slice(margin.end)) ? metric : undefined
}

const LEVEL = /^(?:greater|less|more|higher|lower|above|below|over|under|equal|at\s+least|not|between|[<>≤≥]|أقل|اقل|أكثر|اكثر|أكبر|اكبر|أعلى|اعلى|أدنى|ادنى|يساوي|تساوي|لا\s+يقل|لا\s+يزيد|لا\s+يتجاوز|بين|ما\s+بين)/i
/** A row may wrap, so its rate can stand up to two lines below its first word. */
const ROW_LINES = 3

type Level = Readonly<{ bps: string; rate: readonly [number, number]; condition: string; row: readonly [number, number] }>

type Grid = Readonly<{ header: readonly [number, number]; levels: readonly Level[]; /** Every row was read. */ complete: boolean }>

/** The pricing table in a clause, level by level. */
function pricingGrid(text: string, lexicon: Lexicon): Grid | undefined {
  const lines = [...text.matchAll(/[^\n]+/g)].map(line => ({ text: line[0], start: line.index, end: line.index + line[0].length }))
  const at = lines.findIndex(line => gridHeader(line.text, lexicon))
  if (at < 0) return
  const metric = gridHeader(lines[at].text, lexicon)!, column = lines[at].text.slice(metric.start, metric.end)
  const levels: Level[] = []
  let complete = true
  for (let next = at + 1; next < lines.length && LEVEL.test(lines[next].text.trim());) {
    const { start } = lines[next]
    const row = lines.slice(next, next + ROW_LINES).findIndex(({ end }) => {
      const rate = parseRate(text.slice(start, end))
      return rate.ok && /^\s*(?:per\s+annum|p\.\s?a\.|سنوياً|سنويا|في\s+السنة)?\s*$/i.test(text.slice(start + rate.value.end, end))
    })
    if (row < 0) { complete = false; break }
    const { end } = lines[next + row], rate = parseRate(text.slice(start, end)), level = rate.ok ? text.slice(start, start + rate.value.start).trim() : ''
    if (!rate.ok || !parseRatio(level).ok) { complete = false; break }
    levels.push({ bps: rate.value.value.bps, rate: [start + rate.value.start, start + rate.value.end],
      condition: `${column}: ${level}`, row: [start, end] })
    next += row + 1
  }
  return { header: [lines[at].start, lines[at].end], levels, complete: complete && levels.length > 0 }
}

export const pricing = defineExtractor({
  key: 'facilities.pricing', version: 2, documents: ['facility_agreement'],
  targets: [...fields('pricing_term', ['rate_type', 'benchmark', 'margin_bps'], ['agreement', 'facility']),
    ...fields('margin_step', ['margin_bps', 'condition'], ['pricing_term']), ...fields('facility', ['benchmark']), object('margin_step')],
  run(clause, { lexicon }) {
    const { text } = clause
    const found: Candidate[] = [], own: Candidate[] = []
    const tranche = scope(text)
    const owner = record('pricing_term', tranche ?? 'agreement')
    const rates = new Set<number>(), stated = new Set<string>()
    const steps = matchTerms(text, lexicon, 'step_down')
    const margin = (rate: Extract<ReturnType<typeof parseRate>, { ok: true }>['value']) => {
      rates.add(rate.start)
      stated.add(rate.value.bps)
      own.push(value(owner, 'margin_bps', rate.value.bps, cite(clause, rate.start, rate.end)))
    }

    const benchmarks = benchmarksOf(text, lexicon), shared = perFacility(text, benchmarks)
    for (const [key, { name, start, end, exact }] of shared ?? benchmarks.map(row => [undefined, row] as const)) {
      const evidence = cite(clause, start, end), confidence = exact ? 0.96 : 0.6
      if (key) found.push(value(record('facility', key), 'benchmark', name, evidence, confidence))
      else own.push(value(owner, 'benchmark', name, evidence, confidence))
      const plus = /^\s*(?:plus|\+|زائد(?:اً|ا)?|مضاف(?:اً|ا)\s+[إا]ليه|بالإضافة\s+[إا]لى|بالاضافة\s+[إا]لى)\s*/i.exec(text.slice(end))
      const rate = plus && parseRate(text, end)
      if (plus && rate?.ok && rate.value.start - end <= plus[0].length) margin(rate.value)
    }
    for (const named of matchTerms(text, lexicon, 'margin')) {
      const rate = parseRate(text, named.end)
      if (!rate.ok || rate.value.start - named.end > NEAR || rates.has(rate.value.start)) continue
      if (steps.some(step => step.start < rate.value.start && step.end > named.end)) continue
      margin(rate.value)
    }

    let count = 0
    const step = (): Owner<'margin_step'> => record('margin_step', `${owner.key}.${++count}`)
    for (const { end } of steps) {
      const rate = parseRate(text, end)
      if (!rate.ok || rate.value.start - end > 3) continue
      const lower = step(), after = /^\s*(?:per\s+annum|p\.\s?a\.|سنوياً|سنويا|في\s+السنة)?\s*[,،]?\s*/i.exec(text.slice(rate.value.end))!
      const from = rate.value.end + after[0].length
      const condition = citeTrimmed(clause, from, from + text.slice(from).search(/\.(?:\s|$)|[;؛]|$/))
      found.push(value(lower, 'margin_bps', rate.value.value.bps, cite(clause, rate.value.start, rate.value.end)),
        link(lower, 'pricing_term', owner, cite(clause, rate.value.start, rate.value.end)))
      if (condition.quote) found.push(value(lower, 'condition', condition.quote, condition, 0.92))
    }
    const grid = pricingGrid(text, lexicon)
    for (const level of grid?.levels ?? []) {
      if (stated.has(level.bps)) continue
      const at = step(), row = cite(clause, ...level.row)
      // The measure is the name of the column, so the condition is put together from the table.
      found.push(value(at, 'margin_bps', level.bps, cite(clause, ...level.rate)), link(at, 'pricing_term', owner, row),
        derived(at, 'condition', { value: level.condition.replace(/\s+/g, ' '), evidence: row, confidence: 0.92 }))
    }
    if (grid && !grid.complete) found.push(unread(AGREEMENT, 'margin_step', cite(clause, ...grid.header), 'facilities.grid_not_read'))

    if (own.length || found.length) {
      // A clause that speaks of both interest and profit settles neither.
      for (const said of matchTerms(text, lexicon, 'rate_type')) {
        own.push(value(owner, 'rate_type', said.value, cite(clause, said.start, said.end), said.exact ? 0.96 : 0.6))
      }
      own.push(link(owner, 'agreement', AGREEMENT, clause.span))
      if (tranche) own.push(link(owner, 'facility', record('facility', tranche), clause.span))
    }
    return [...own, ...found]
  },
})
