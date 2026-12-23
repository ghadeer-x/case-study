/**
 * Read the first interest rate at or after an offset, in basis points: "3.25% per annum" → "325", "325 bps" → "325".
 *
 * Rules:
 * - Convert exactly: per cent × 100. (blueprints/facilities.yaml, margin_bps)
 * - A range such as "3-4%" or "3% to 4%" is not one rate and is refused. So is "from 3% to 4%": a person decides.
 * - Report whether the text states the rate per annum. The parser does not assume it.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { asciiDigits, shiftDecimal, type Parsed } from '#domain/parsers/numbers'

export type Rate = Readonly<{ bps: string; perAnnum: boolean }>

const RATE = /(?<![\w.])(\d+(?:\.\d+)?)\s*(%|٪|per\s?cent\b|percent\b|bps\b|bp\b|basis\s+points?\b|بالمائة|بالمئة|في\s+المائة|في\s+المئة|نقطة\s+أساس|نقاط\s+أساس)/gi
const RANGE_BEFORE = /\d\s*(?:[%٪]\s*)?(?:[-–—]|to|إلى|الى)\s*$/i
const RANGE_AFTER = /^\s*(?:[-–—]|to|إلى|الى)\s*\d/i
const PER_ANNUM = /^\s*(?:per\s+annum|p\.\s?a\.|a\s+year|per\s+year|سنوياً|سنويا|في\s+السنة)/i

export function parseRate(text: string, from = 0): Result<Parsed<Rate>> {
  const digits = asciiDigits(text)
  RATE.lastIndex = from
  const match = RATE.exec(digits)
  if (!match) return refused('no_match')
  const [all, value, unit] = match
  const end = match.index + all.length
  if (RANGE_BEFORE.test(digits.slice(Math.max(0, match.index - 12), match.index)) ||
      RANGE_AFTER.test(digits.slice(end))) return refused('ambiguous_rate')
  const bps = /^(?:b|نقطة|نقاط)/i.test(unit) ? shiftDecimal(value, 0) : shiftDecimal(value, 2)
  return { ok: true, value: { value: { bps, perAnnum: PER_ANNUM.test(digits.slice(end)) }, start: match.index, end } }
}
