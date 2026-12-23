/**
 * An amendment letter: its date, the clauses it changes, when the change applies, and each new value: a covenant limit, a
 * margin, a committed amount or a maturity date.
 *
 * Rules:
 * - The letter's date and the date a change takes effect are different facts. (vocabulary.ttl, Amendment)
 * - A replacement limit keeps the original reachable: the new limit names the clause it overrides as an unresolved
 *   reference, matched to the agreement's limit during review. The original is never changed. (facilities.yaml)
 * - A limit on an amount, such as net worth, is read as money with its currency. (domain/contract.ts)
 * - A change listed for named test dates "only" applies on those dates and ends with the last one.
 * - A letter may change several clauses. Each lettered change is read on its own, and the letter lists them all.
 *   (resolvers/letter_terms.ts)
 * - A new margin, amount or maturity date names the term it changes as an unresolved reference. (changed_value.ts)
 * - A change no rule can read is shown to a person with its passage. Until someone records it, the old term would look
 *   current. One that was read beside it in the same clause does not hide it. A change in a sentence that cites no clause is
 *   shown too, because its place in the agreement is unknown.
 * - A letter dated before the agreement it cites is a contradiction for a person, never corrected.
 * - A letter that does not identify its agreement leaves that link for a person to choose.
 * @module
 */
import { defineExtractor, type Candidate, type Clause, type Lexicon, matchTerms, parseDate, parseClauseRef, type Span } from '@a27/document-extraction'
import { isAmountMetric, letterPredates } from '#domain/contract'
import { type At, changeVerbs, newAmount, type ChangedTerm, endsOn, movesSomething, newRatio, readChange, type ReadChange, sentenceEnd, sentenceStart, subjectOf } from '#extraction/changed_value'
import {
  cite, type FacilitiesObject, fields, gap, headingOf, LETTER, link, object, type Owner, record, refer, UNNAMED, unmatched, unread, value,
} from '#extraction/records'

const HEADING = /^(?:(?:(?:[A-Z]+[ -])*AMENDMENT(?: AND [A-Z]+)? LETTER|Amendment(?:\s+and\s+Restatement)?\s+(?:Letter|to\s+(?:the\s+)?(?:Loan|Credit|Facility)\s+Agreement))\b(?:\s+[Dd]ated\s+)?|(?:خطاب\s+تعديل|ملحق\s+تعديل|اتفاقية\s+تعديل)(?:\s+(?:(?:المؤرخ|المؤرخة|مؤرخ|مؤرخة)\s+(?:في\s+)?|بتاريخ\s+))?)/
const AMENDMENT_SUBJECT = /(?:\b(?:Amendment(?:\s+and\s+Restatement)?\s+to\s+(?:the\s+)?(?:Loan|Credit|Facility)\s+Agreement|agrees\s+to\s+amend\s+the\s+(?:Loan|Credit|Facility)\s+Agreement)\b|تعديل\s+(?:على\s+)?(?:اتفاقية|عقد)\s+(?:التسهيلات|القرض|التمويل|المرابحة))/i
const CITED = /(?:\bagreement\s+dated\s+|(?:اتفاقية|عقد)\s+(?:التسهيلات|القرض|التمويل|المرابحة)?\s*(?:(?:المؤرخة|المؤرخ|مؤرخة|مؤرخ)\s+(?:في\s+)?|بتاريخ\s+))/i
const EFFECTIVE = /(?:\b(?:with effect|effective|permanently)(?:\s+from)?\s+(?:the\s+(?:quarter|period|financial year)\s+ending\s+)?(?=\d|[A-Z][a-z]+\s+\d)|(?:اعتباراً\s+من|اعتبارا\s+من|يسري\s+(?:اعتباراً\s+|اعتبارا\s+)?من|تسري\s+(?:اعتباراً\s+|اعتبارا\s+)?من|بدءاً\s+من|بدءا\s+من)\s+(?:تاريخ\s+)?(?=[\d\u0660-\u0669]))/i
const TEST_DATES = /(?:\btest dates?\s+(?:falling\s+)?on\s+|(?:لتواريخ|تواريخ)\s+الاختبار\s+(?:الواقعة\s+في|الموافقة\s+لـ?|في)\s+)/i

/** The letter's own date, and the agreement it leaves for a person to choose. */
function letterHeading(clause: Clause): Candidate[] {
  const { text } = clause
  const heading = HEADING.exec(text)
  if (!heading) {
    const subject = AMENDMENT_SUBJECT.exec(text)
    return subject ? [unmatched(LETTER, 'agreement', cite(clause, subject.index, subject.index + subject[0].length))] : []
  }
  const found: Candidate[] = [], dated = parseDate(text, heading[0].length)
  if (dated.ok && dated.value.start - heading[0].length < 3) {
    found.push(value(LETTER, 'letter_date', dated.value.value, cite(clause, dated.value.start, dated.value.end)))
    const cited = CITED.exec(text), agreed = cited && parseDate(text, cited.index + cited[0].length)
    if (agreed?.ok && letterPredates(dated.value.value, agreed.value.value)) {
      found.push(gap(LETTER, 'letter_date', 'conflict', cite(clause, agreed.value.start, agreed.value.end), 'facilities.letter_before_agreement'))
    }
  }
  return [...found, unmatched(LETTER, 'agreement', cite(clause, 0, heading[0].trimEnd().length))]
}

/** When a clause applies: its first day, the test dates it lists, and whether it applies on those dates only. */
type When = Readonly<{ starts?: At<string>; tests: readonly At<string>[]; only: boolean }>

function whenOf({ text }: Clause): When {
  const effective = EFFECTIVE.exec(text)
  const start = effective && parseDate(text, effective.index + effective[0].length)
  const starts = start?.ok && start.value.start === effective!.index + effective![0].length ? start.value : undefined
  const listed = TEST_DATES.exec(text), tests: At<string>[] = []
  if (listed) {
    const end = sentenceEnd(text, listed.index)
    for (let at = listed.index + listed[0].length; at < end;) {
      const date = parseDate(text, at)
      if (!date.ok || date.value.end > end) break
      tests.push(date.value)
      at = date.value.end
    }
  }
  return { ...(starts ? { starts } : {}), tests, only: !!listed && /(?:\bonly\b|فقط|حصراً|حصرًا|دون\s+غيرها)/i.test(text.slice(listed.index, sentenceEnd(text, listed.index))) }
}

/** The days a letter or a new limit applies. A change for named test dates only ends with the last one. */
function applies(clause: Clause, owner: Owner<'amendment'> | Owner<'covenant_limit'>, { starts, tests, only }: When, until?: At<string>): Candidate[] {
  const last = tests.at(-1), quote = ({ start, end }: At<string>) => cite(clause, start, end)
  return [
    ...(starts ? [value(owner, 'effective_date', starts.value, quote(starts))] : []),
    ...(last ? [value(owner, 'test_dates', tests.map(test => test.value), cite(clause, tests[0].start, last.end))] : []),
    ...(only && last ? [value(owner, 'end_date', last.value, quote(last), 0.92)]
      : until ? [value(owner, 'end_date', until.value, quote(until))] : []),
  ]
}

/** The clause numbers a passage cites, as the letter writes them. */
type Reference = Readonly<{ clauses: string; quote: Span; start: number; end: number }>

/** A margin, amount or maturity date, with the name of the term it changes for a person to match. */
function changedTerm(clause: Clause, key: string, change: ReadChange, reference: Reference, starts?: At<string>): Candidate[] {
  const owner = record('term_change', key)
  const { name, facility, to, ends } = change
  const evidence = cite(clause, to.start, to.end), named = cite(clause, name.start, name.end)
  return [
    value(owner, 'changed_term', change.term, named),
    value(owner, 'clause', reference.clauses, reference.quote),
    link(owner, 'amendment', LETTER, cite(clause, name.start, to.end)),
    ...(change.term === 'margin' ? [value(owner, 'margin_bps', change.to.value, evidence)]
      : change.term === 'maturity' ? [value(owner, 'maturity_date', change.to.value, evidence)]
      : [value(owner, 'commitment_amount', change.to.value.amount, evidence), value(owner, 'currency', change.to.value.currency, evidence)]),
    refer(owner, change.term === 'margin' ? 'pricing_term' : 'facility',
      change.term === 'margin'
        ? 'Margin' + (facility ? ' of ' + (/^[A-Z]/.test(facility.value) ? 'Facility ' + facility.value : facility.label) : '')
        : (/^[A-Z]/.test(facility!.value) ? 'Facility ' + facility!.value : facility!.label),
      facility ? cite(clause, facility.start, facility.end) : named, 0.92),
    ...(ends ? [value(owner, 'end_date', ends.value, cite(clause, ends.start, ends.end))] : []),
    ...(starts ? [value(owner, 'effective_date', starts.value, cite(clause, starts.start, starts.end))] : []),
  ]
}

/** A new covenant limit, with the clause it overrides for a person to match. */
function changedLimit(clause: Clause, metric: string | undefined, from: number, limit: At<Readonly<{ amount: string; currency?: string }>>, reference: Reference, when: When): Candidate[] {
  const owner = record('covenant_limit', metric ?? UNNAMED), evidence = cite(clause, limit.start, limit.end)
  return [
    value(owner, 'threshold', limit.value.amount, evidence),
    ...(limit.value.currency ? [value(owner, 'currency', limit.value.currency, evidence)] : []),
    value(owner, 'clause', reference.clauses, reference.quote),
    link(owner, 'amendment', LETTER, cite(clause, from, limit.end)),
    refer(owner, 'covenant', 'clause ' + reference.clauses, reference.quote, 0.92),
    refer(owner, 'overrides', 'clause ' + reference.clauses, reference.quote, 0.92),
    ...applies(clause, owner, when, endsOn(clause.text, limit.end)),
  ]
}

/** The record each changed term belongs to, for one no rule could read. */
const OWNER: Record<ChangedTerm, FacilitiesObject> = { margin: 'pricing_term', commitment: 'facility', maturity: 'facility' }

/** The kinds of record a change the rules cannot read is about, by its words. */
function changedObjects(text: string, covenant: boolean): FacilitiesObject[] {
  const found: FacilitiesObject[] = []
  if (covenant) found.push('covenant_limit')
  if (/\b(?:margin|benchmark|profit rate)\b|هامش|سايبور|معدل\s+الربح|سعر\s+الفائدة/i.test(text)) found.push('pricing_term')
  if (/\b(?:commitment|maturity|utili[sz]ation|repayment)\b|التزام|استحقاق|سحب|سداد/i.test(text)) found.push('facility')
  if (/\b(?:security|mortgage|pledge|guarantee)\b|ضمان|رهن|كفالة/i.test(text)) found.push('security')
  return found
}

const notRead = (clause: Clause, names: Iterable<FacilitiesObject>) =>
  [...new Set(names)].map(name => unread(LETTER, name, clause.span, 'facilities.change_not_read'))

/** Every value a passage that cites a clause changes. What it changes that no rule can read goes to a person. */
function citedChanges(clause: Clause, lexicon: Lexicon, reference: Reference, when: When): Candidate[] {
  const { text } = clause
  const metrics = matchTerms(text, lexicon, 'covenant_metric')
  const found: Candidate[] = [], missed: FacilitiesObject[] = []
  const allVerbs = changeVerbs(text, lexicon)
  const afterRef = allVerbs.filter(verb => verb.start >= reference.end)
  const verbs = afterRef.length ? afterRef
    : allVerbs.filter(verb => verb.start >= sentenceStart(text, reference.start) && verb.start < reference.start)
  let after = afterRef.length ? reference.end : sentenceStart(text, reference.start), terms = 0
  for (const verb of verbs) {
    if (verb.start < after) continue
    const subject = subjectOf(text, verb, after)
    const change = subject && readChange(clause, verb, subject, !!when.starts)
    if (change) {
      // A letter can change one term twice, from different days. Each change is its own record.
      const key = [change.term, clause.number ?? clause.id, ...(terms++ ? [terms] : [])].join('.')
      found.push(...changedTerm(clause, key, change, reference, when.starts))
      after = change.end
      continue
    }
    const metricBefore = metrics.filter(match => match.end <= verb.start).at(-1)?.value
    const metricAfter = !metricBefore ? metrics.find(match => match.start >= verb.end && match.start < sentenceEnd(text, verb.end))?.value : undefined
    const metric = metricBefore ?? metricAfter
    const ratio = isAmountMetric(metric) ? undefined : newRatio(text, verb)
    const limit = ratio ? { ...ratio, value: { amount: ratio.value } } : isAmountMetric(metric) ? newAmount(text, verb) : undefined
    if (limit) {
      found.push(...changedLimit(clause, metric, verb.start, limit, reference, when))
      after = limit.end
    } else if (subject) missed.push(OWNER[subject.term])
  }
  if (!found.length) missed.push(...changedObjects(text, metrics.length > 0))
  // Even the kind of change is unclear, so the clauses themselves need a person.
  if (!found.length && !missed.length) return [gap(LETTER, 'clauses', 'uncertain', clause.span, 'facilities.change_not_read')]
  return [...found, ...notRead(clause, missed)]
}

/** A change in a passage that cites no clause. Its place in the agreement is unknown, so a person reads it. */
function uncitedChanges(clause: Clause, lexicon: Lexicon): Candidate[] {
  const { text } = clause
  return notRead(clause, changeVerbs(text, lexicon).flatMap((verb): FacilitiesObject[] => {
    const subject = subjectOf(text, verb, 0)
    if (subject) return movesSomething(text, verb) ? [OWNER[subject.term]] : []
    return (newRatio(text, verb) || newAmount(text, verb)) && matchTerms(text, lexicon, 'covenant_metric').some(match => match.end <= verb.start || (match.start >= verb.end && match.start < sentenceEnd(text, verb.end))) ? ['covenant_limit'] : []
  }))
}

export const amendment = defineExtractor({
  key: 'facilities.amendment', version: 4, documents: ['amendment_letter'],
  targets: [...fields('amendment', ['letter_date', 'effective_date', 'end_date', 'test_dates', 'clauses'], ['agreement']),
    ...fields('covenant_limit', ['threshold', 'currency', 'effective_date', 'end_date', 'test_dates', 'clause'], ['amendment', 'covenant', 'overrides']),
    ...fields('term_change', ['changed_term', 'margin_bps', 'commitment_amount', 'currency', 'maturity_date', 'effective_date', 'end_date', 'clause'],
      ['amendment', 'pricing_term', 'facility']),
    object('covenant_limit'), object('pricing_term'), object('facility'), object('security')],
  run(clause, { lexicon, clause: other }) {
    const { text } = clause
    const when = whenOf(clause), cited = parseClauseRef(text)
    const heading = (clause.parent ? headingOf(clause, other(clause.parent)) : clause.heading) ?? ''
    const { starts } = when
    if (!cited.ok) {
      // "1. Amendments Effective 1 July 2025" dates every lettered change below it.
      const dated = starts && heading.includes(text.slice(starts.start, starts.end))
      return [...letterHeading(clause),
        ...(dated ? [value(LETTER, 'effective_date', starts.value, cite(clause, starts.start, starts.end))] : []),
        ...uncitedChanges(clause, lexicon)]
    }
    const { value: clauses, start, end } = cited.value
    const reference = { clauses: clauses.join(', '), quote: cite(clause, start, end), start, end }
    return [...letterHeading(clause), value(LETTER, 'clauses', clauses, reference.quote),
      // A lettered change may start later than the letter. Its date belongs to the letter only when the letter has no other.
      ...(/\beffective\b|اعتباراً|اعتبارا|يسري|تسري/i.test(heading) ? [] : applies(clause, LETTER, when)),
      ...citedChanges(clause, lexicon, reference, when)]
  },
})
