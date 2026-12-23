/**
 * Find a lexicon group's phrases in text, word by word, and return what each one means.
 *
 * Rules:
 * - Compare words after folding case, Unicode forms, Arabic diacritics, tatweel and letter variants. A diacritic is
 *   a Unicode mark, so it stays inside its word until folding removes it.
 * - At each position the longest phrase wins, so "Leverage Ratio" is one match, not "Leverage" and "Ratio".
 * - A word of five or more letters may differ by one edit, to survive OCR. Such a match is marked inexact.
 * - A candidate phrase, such as "Debt to EBITDA" for leverage, is reported as a candidate. (contracts/lexicon.ts)
 * @module
 */
import type { Lexicon } from '#domain/contracts/lexicon'

export type TermMatch = Readonly<{
  group: string; value: string; term: string; start: number; end: number
  /** Matched through a candidate phrase. */ candidate: boolean
  /** Every word matched without an OCR allowance. */ exact: boolean
}>

type Word = { text: string; start: number; end: number }

export function fold(word: string) {
  return word.normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
}

export function words(text: string): Word[] {
  return [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].map(match =>
    ({ text: fold(match[0]), start: match.index, end: match.index + match[0].length }))
}

/** True when the two words are equal or one insertion, deletion or substitution apart. */
function oneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else { i++; j++ }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

export function matchTerms(text: string, lexicon: Lexicon, group: string): TermMatch[] {
  const phrases = Object.entries(lexicon[group] ?? {}).flatMap(([value, entry]) => [
    ...entry.terms.map(term => ({ value, term, candidate: false })),
    ...(entry.candidates ?? []).map(term => ({ value, term, candidate: true })),
  ]).map(phrase => ({ ...phrase, words: words(phrase.term).map(word => word.text) }))
    .filter(phrase => phrase.words.length)
  const found = words(text), matches: TermMatch[] = []
  for (let at = 0; at < found.length;) {
    let best: (typeof phrases[number] & { exact: boolean }) | undefined
    for (const phrase of phrases) {
      if (at + phrase.words.length > found.length) continue
      let exact = true, fits = true
      for (const [index, word] of phrase.words.entries()) {
        const seen = found[at + index].text
        if (seen === word) continue
        if (word.length >= 5 && oneEdit(seen, word)) exact = false
        else { fits = false; break }
      }
      if (!fits) continue
      const better = !best || phrase.words.length > best.words.length ||
        (phrase.words.length === best.words.length && exact && !best.exact)
      if (better) best = { ...phrase, exact }
    }
    if (!best) { at++; continue }
    const last = found[at + best.words.length - 1]
    matches.push({ group, value: best.value, term: best.term, start: found[at].start, end: last.end,
      candidate: best.candidate, exact: best.exact })
    at += best.words.length
  }
  return matches
}
