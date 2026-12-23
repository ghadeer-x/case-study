/**
 * What a letter changes a margin, a committed amount or a maturity date to, and until when.
 *
 * Rules:
 * - The new value is the one the wording moves to: "from 3.75% to 3.50%" gives 3.50%. An old value or a difference, as in
 *   "increased by USD 5,000,000", is never the new value.
 * - A change that hangs on a condition, a period no date states, or the start of something else is left unread. A person
 *   records it, because its plain value would look like it always applies.
 * - A step-down or default margin is not the margin.
 * @module
 */
import {
  matchTerms, parseDate, parseMoney, parseRate, parseRatio, type Clause, type Lexicon, type TermMatch,
} from '@a27/document-extraction'
import type { SuiteObjects } from '@a27/ontology-sdk/objects'
import { normalizeTrancheKey, TRANCHE } from '#extraction/records'

export type ChangedTerm = SuiteObjects['facilities.term_change']['properties']['changed_term']
/** A value read from the text, with where it stands. */
export type At<T> = Readonly<{ value: T; start: number; end: number }>
type Parser<T> = (text: string, from?: number) => { ok: true; value: At<T> } | { ok: false }

export const sentenceEnd = (text: string, from: number) => from + text.slice(from).search(/\.(?:\s|$)|$/)
export const sentenceStart = (text: string, before: number) => Math.max(0, text.slice(0, before).search(/\.\s(?!.*\.\s)/s) + 1)

/** Follow the wording from a change verb to the value it ends at. */
export function movedTo<T>(text: string, verb: TermMatch, parse: Parser<T>, words = 'to|be|at'): At<T> | undefined {
  const until = sentenceEnd(text, verb.end)
  const exactly = (from: number): At<T> | 'unclear' | undefined => {
    const start = from + text.slice(from).search(/\S|$/), rest = text.slice(start, until)
    const found = parse(rest)
    if (found.ok && found.value.start === 0) return { value: found.value.value, start, end: start + found.value.end }
    return /^(?:[A-Z$€£]{1,3}\s?)?[\d\u0660-\u0669]/.test(rest) ? 'unclear' : undefined
  }
  if (verb.term === 'shall be' || verb.term === 'يصبح' || verb.term === 'تصبح') {
    const found = exactly(verb.end)
    if (found) return found === 'unclear' ? undefined : found
  }
  const link = new RegExp(String.raw`(?:\b(from|${words})\s+|(?<![\p{L}\p{N}])(من|إلى|الى|لتصبح|ليصبح|حتى|لغاية|عند)\s+)`, 'giu')
  link.lastIndex = verb.end
  for (let next = link.exec(text); next && next.index < until; next = link.exec(text)) {
    const word = next[1] ?? next[2]
    const found = exactly(link.lastIndex)
    if (/^(?:from|من)$/i.test(word)) {
      if (found && found !== 'unclear') link.lastIndex = found.end
    } else if (found) return found === 'unclear' ? undefined : found
  }
}

/** The last day a change applies, when the words after `from` give one. */
export function endsOn(text: string, from: number) {
  const until = /(?:\b(?:until|through|up to|ending on)(?:\s+and\s+including)?\s+(?=\d|[A-Z][a-z]+\s+\d)|(?<![\p{L}\p{N}])(?:حتى|لغاية|إلى\s+غاية|الى\s+غاية|وينتهي\s+في|وتنتهي\s+في)(?:\s+تاريخ)?\s+(?=[\d\u0660-\u0669]))/iu
    .exec(text.slice(from, sentenceEnd(text, from)))
  const day = until && parseDate(text, from + until.index + until[0].length)
  return day?.ok && day.value.start === from + until!.index + until![0].length ? { ...day.value, said: from + until!.index } : undefined
}

const TERMS: readonly (readonly [ChangedTerm, RegExp])[] = [
  ['margin', /(?:\bmargin\b|(?<![\p{L}\p{N}])(?:و|ف|ب|ل)?(?:ال)?هامش(?:\s+(?:الربح|الفائدة|المطبق))?(?![\p{L}\p{N}]))/giu],
  ['commitment', /(?:\bcommitments?\b(?!\s+fee)|(?<![\p{L}\p{N}])(?:و|ف|ب|ل)?(?:مبلغ\s+)?(?:ال)?(?:التزام|حد\s+التسهيل|قيمة\s+التسهيل)(?![\p{L}\p{N}]))/giu],
  ['maturity', /(?:\b(?:final\s+)?maturity(?:\s+date)?\b|\b(?:final\s+repayment|termination)\s+date\b|(?<![\p{L}\p{N}])(?:و|ف|ب|ل)?تاريخ\s+الاستحقاق(?:\s+النهائي)?(?![\p{L}\p{N}]))/giu],
]
const OTHER_MARGIN = /\b(?:step(?:ped)?[- ]?down|default|fee)\b|التأخير|تخفيض|رسوم/i
const CONDITION = /(?:\b(?:if|provided|subject to|so long as|for so long|while|unless|until|upon|following|in the event|for (?:the|a|any|each) (?:period|quarter|financial|interest|test))\b|(?<![\p{L}\p{N}])(?:إذا|اذا|شريطة|بشرط|طالما|ما\s+لم|في\s+حال)(?![\p{L}\p{N}]))/iu
const STARTS = /\b(?:with effect|effective)\b|اعتباراً\s+من|اعتبارا\s+من|يسري\s+من|تسري\s+من/i

/** What one change verb is about, by the nearest term named before it (or right after it in Arabic V-S-O order). */
export function subjectOf(text: string, verb: TermMatch, after: number) {
  const from = Math.max(after, sentenceStart(text, verb.start))
  const before = TERMS.flatMap(([term, words]) => [...text.slice(from, verb.start).matchAll(words)]
    .map(match => ({ term, start: from + match.index, end: from + match.index + match[0].length })))
  // The heading in "Clause 4 (Final Maturity Date): …" is not a second subject. The nearest name wins.
  const nearest = before.sort((a, b) => b.end - a.end)[0]
  if (nearest) return { ...nearest, text: text.slice(from, verb.start) }
  // Arabic V-S-O order: "يُعدل هامش الربح للتسهيل أ إلى 3.00%".
  const sentence = sentenceEnd(text, verb.end)
  const stop = text.slice(verb.end, sentence).search(/(?<![\p{L}\p{N}])(?:من|إلى|الى|حتى|لغاية|لتصبح|ليصبح)\s+/u)
  const afterEnd = stop >= 0 ? verb.end + stop : sentence
  const following = TERMS.flatMap(([term, words]) => [...text.slice(verb.end, afterEnd).matchAll(words)]
    .map(match => ({ term, start: verb.end + match.index, end: verb.end + match.index + match[0].length })))
  const first = following.sort((a, b) => a.start - b.start)[0]
  return first && { ...first, text: text.slice(verb.end, afterEnd) }
}

export type ReadChange = Readonly<{
  name: At<string>; facility?: At<string> & Readonly<{ label: string }>; end: number
  ends?: At<string>
}> & (Readonly<{ term: 'margin'; to: At<string> }> | Readonly<{ term: 'maturity'; to: At<string> }>
  | Readonly<{ term: 'commitment'; to: At<Readonly<{ amount: string; currency: string }>> }>)

/** One changed term, or undefined when a person has to read it. `startKnown` tells whether the clause dates it. */
export function readChange(clause: Clause, verb: TermMatch, subject: NonNullable<ReturnType<typeof subjectOf>>, startKnown: boolean): ReadChange | undefined {
  const { text } = clause
  const { term } = subject
  const from = sentenceStart(text, verb.start)
  const named = [...text.slice(from, sentenceEnd(text, verb.end)).matchAll(TRANCHE)]
    .map(match => ({ value: normalizeTrancheKey(match[1] ?? match[2]), label: match[0], start: from + match.index, end: from + match.index + match[0].length }))
  const facility = named.at(0)
  if (named.some(row => row.value !== facility?.value) || term !== 'margin' && !facility) return
  if (term === 'margin' && OTHER_MARGIN.test(subject.text)) return
  const moved = term === 'margin' ? movedTo(text, verb, parseRate) : term === 'commitment' ? movedTo(text, verb, parseMoney)
    : movedTo(text, verb, parseDate, 'to|be|until')
  if (!moved) return
  const ends = endsOn(text, moved.end), sentence = sentenceEnd(text, verb.end)
  const rest = text.slice(moved.end, ends?.said ?? sentence) + text.slice(ends?.end ?? sentence, sentence)
  if (CONDITION.test(rest) || !startKnown && STARTS.test(text.slice(from, sentence))) return
  const about = { name: { value: text.slice(subject.start, subject.end), start: subject.start, end: subject.end }, end: moved.end,
    ...(facility ? { facility } : {}), ...(ends ? { ends } : {}) }
  const { start, end } = moved
  if (term === 'margin') return { ...about, term, to: { value: (moved.value as { bps: string }).bps, start, end } }
  if (term === 'commitment') return { ...about, term, to: { value: moved.value as { amount: string; currency: string }, start, end } }
  return { ...about, term, to: { value: moved.value as string, start, end } }
}

/** "As amended by this letter" changes nothing itself. A verb that says how a term moved does, and so does a new figure. */
export function movesSomething(text: string, verb: TermMatch) {
  return !/^(?:amended|changed|set|shall be|تعديل|تغيير|يعدل|تعدل)$/.test(verb.term) || /[\d\u0660-\u0669]/.test(text.slice(verb.end, sentenceEnd(text, verb.end)))
}

export const newRatio = (text: string, verb: TermMatch) => movedTo(text, verb, parseRatio)
export const newAmount = (text: string, verb: TermMatch) => movedTo(text, verb, parseMoney)
export const changeVerbs = (text: string, lexicon: Lexicon) => matchTerms(text, lexicon, 'amendment_change')
