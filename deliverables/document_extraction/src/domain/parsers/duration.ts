/**
 * Read the first period at or after an offset: "sixty (60) months" → P60M, "five years" → P5Y, "twelve-month" → P12M.
 *
 * Rules:
 * - When the words and the figure are both written and disagree, as in "sixty (50) months", the period is refused.
 * - A period is not a date. "60 months after the Utilisation Date" gives no maturity date. (facilities.yaml)
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { asciiDigits, NUMBER_WORDS, wordNumber, type Parsed } from '#domain/parsers/numbers'

export type Duration = Readonly<{ count: number; unit: 'day' | 'week' | 'month' | 'year'; iso: string }>

const WORD = `(?:${NUMBER_WORDS.join('|')})`
const DURATION = new RegExp(
  String.raw`(?:\b(${WORD}(?:[\s-]+(?:and[\s-]+)?${WORD})*)(?:\s*\(\s*(\d+)\s*\))?|(?<![\w.])(\d+))[\s-]+(day|week|month|year)s?\b`, 'gi')
const LETTER = { day: 'D', week: 'W', month: 'M', year: 'Y' } as const

export function parseDuration(text: string, from = 0): Result<Parsed<Duration>> {
  DURATION.lastIndex = from
  const match = DURATION.exec(asciiDigits(text))
  if (!match) return refused('no_match')
  const [all, words, figureInWords, figure, unitText] = match
  const spelled = words ? wordNumber(words) : undefined
  const written = figureInWords ?? figure
  if (spelled !== undefined && written !== undefined && spelled !== Number(written)) return refused('conflicting_duration')
  const count = spelled ?? Number(written)
  if (!Number.isInteger(count) || count <= 0) return refused('invalid_number')
  const unit = unitText.toLowerCase() as Duration['unit']
  return { ok: true, value: { value: { count, unit, iso: `P${count}${LETTER[unit]}` }, start: match.index, end: match.index + all.length } }
}
