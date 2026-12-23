/**
 * Read the first financial ratio at or after an offset: "3.50:1", "3.50 to 1", "3.5x", "3.5 times".
 *
 * Rules:
 * - Keep the stated precision: "3.50:1" → "3.50". (blueprints/facilities.yaml)
 * - Only a ratio to one is a covenant threshold. "2:3" is refused rather than divided.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { asciiDigits, type Parsed } from '#domain/parsers/numbers'

const RATIO = /(?<![\w.])(\d+(?:\.\d+)?)\s*(?::\s*(\d+(?:\.\d+)?)|(?:to|إلى|الى)\s+(\d+(?:\.\d+)?)(?=$|[\s،.;:()\-])|[xX×](?![\w])|times\b|(?:مرة|مرات|أضعاف|اضعاف)(?=$|[\s،.;:()\-]))/g

export function parseRatio(text: string, from = 0): Result<Parsed<string>> {
  RATIO.lastIndex = from
  const match = RATIO.exec(asciiDigits(text))
  if (!match) return refused('no_match')
  const [all, value, colon, to] = match
  const base = colon ?? to
  if (base !== undefined && !/^1(?:\.0+)?$/.test(base)) return refused('unsupported_ratio')
  return { ok: true, value: { value, start: match.index, end: match.index + all.length } }
}
