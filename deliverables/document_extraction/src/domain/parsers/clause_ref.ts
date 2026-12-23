/**
 * Read the first reference to clauses at or after an offset: "clause 5(a)" → ["5(a)"],
 * "clauses 5(a) and 7.2" → ["5(a)", "7.2"]. The IDs match the clause tree, so an amendment finds what it changes.
 *
 * Rules:
 * - A range such as "clauses 5 to 8" lists only the two ends it names. The resolver decides what lies between.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { asciiDigits, type Parsed } from '#domain/parsers/numbers'

const REF = String.raw`\d{1,3}(?:\.\d{1,3})*(?:\s?\([a-z0-9أإآابجدهو]{1,4}\))*(?![\d.]|:\d|[%٪,\u066C])`
const NOT_VALUE = String.raw`(?!\s*(?:%|٪|\bbps\b|نقطة|نقاط|ريال|دولار|درهم|دينار|جنيه|يورو|\b(?:SAR|USD|EUR|GBP|AED|JOD|KWD|QAR|BHD|OMR)\b))`
const CLAUSES = new RegExp(
  String.raw`(?:\b[Cc]lauses?|(?:ال)?(?:بندين|بنود|بند|مادتين|مادة|مواد))\s+(${REF}(?:\s*(?:,|،|and|or|to|و|أو|إلى)\s*${REF}${NOT_VALUE})*)`,
  'g',
)

export function parseClauseRef(text: string, from = 0): Result<Parsed<readonly string[]>> {
  CLAUSES.lastIndex = from
  const match = CLAUSES.exec(asciiDigits(text))
  if (!match) return refused('no_match')
  const refs = [...match[1].matchAll(new RegExp(REF, 'g'))].map(ref => ref[0].replace(/\s/g, ''))
  return { ok: true, value: { value: refs, start: match.index, end: match.index + match[0].length } }
}
