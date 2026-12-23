/**
 * Read the first calendar date at or after an offset, as an ISO date: "14 March 2025", "March 14, 2025",
 * "2025-03-14", "14/03/2025".
 *
 * Rules:
 * - A numeric date is accepted only when one reading is possible: "14/03/2025" is day-first, "03/04/2026" is refused.
 * - An impossible date, such as 31 February, is refused instead of rolled into March.
 * - A two-digit year is not read: the century would be a guess.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { asciiDigits, type Parsed } from '#domain/parsers/numbers'

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
  'november', 'december']
const AR_MONTHS: Readonly<Record<string, number>> = {
  'يناير': 1, 'كانون الثاني': 1,
  'فبراير': 2, 'شباط': 2,
  'مارس': 3, 'آذار': 3, 'اذار': 3,
  'أبريل': 4, 'ابريل': 4, 'نيسان': 4,
  'مايو': 5, 'أيار': 5, 'ايار': 5,
  'يونيو': 6, 'حزيران': 6,
  'يوليو': 7, 'تموز': 7,
  'أغسطس': 8, 'اغسطس': 8, 'آب': 8, 'اب': 8,
  'سبتمبر': 9, 'أيلول': 9, 'ايلول': 9,
  'أكتوبر': 10, 'اكتوبر': 10, 'تشرين الأول': 10, 'تشرين الاول': 10,
  'نوفمبر': 11, 'تشرين الثاني': 11,
  'ديسمبر': 12, 'كانون الأول': 12, 'كانون الاول': 12,
}
const AR_MONTH = Object.keys(AR_MONTHS).sort((a, b) => b.length - a.length).join('|')
const MONTH = String.raw`(january|february|march|april|may|june|july|august|september|october|november|december|` +
  String.raw`jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\.?`
const ORDINAL = String.raw`(?:st|nd|rd|th)?`
const FORMS = [
  { kind: 'iso', pattern: String.raw`(\d{4})-(\d{2})-(\d{2})(?!\d)` },
  { kind: 'day_month', pattern: String.raw`(\d{1,2})${ORDINAL}\s+(?:of\s+)?${MONTH}\s*,?\s+(\d{4})(?!\d)` },
  { kind: 'month_day', pattern: String.raw`${MONTH}\s+(\d{1,2})${ORDINAL}\s*,?\s+(\d{4})(?!\d)` },
  { kind: 'ar_day_month', pattern: String.raw`(\d{1,2})\s+(?:من\s+)?(${AR_MONTH})\s*[،,]?\s*(\d{4})(?:\s*م)?(?!\d)` },
  { kind: 'numeric', pattern: String.raw`(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?!\d)` },
] as const
const DATE = new RegExp(String.raw`(?<![\w])(?:` + FORMS.map(form => `(${form.pattern})`).join('|') + ')', 'gi')

function iso(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return
  return date.toISOString().slice(0, 10)
}
const monthOf = (name: string) => MONTHS.findIndex(month => month.startsWith(name.toLowerCase().replace('.', ''))) + 1

export function parseDate(text: string, from = 0): Result<Parsed<string>> {
  DATE.lastIndex = from
  const match = DATE.exec(asciiDigits(text))
  if (!match) return refused('no_match')
  const groups = match.slice(1)
  let value: string | undefined
  // Each form contributes one wrapping group followed by its own three.
  const [iso_, isoY, isoM, isoD, dm, dmD, dmM, dmY, md, mdM, mdD, mdY, ar, arD, arM, arY, num, a, b, y] = groups
  if (iso_) value = iso(+isoY, +isoM, +isoD)
  else if (dm) value = iso(+dmY, monthOf(dmM), +dmD)
  else if (md) value = iso(+mdY, monthOf(mdM), +mdD)
  else if (ar) value = iso(+arY, AR_MONTHS[arM.replace(/\s+/g, ' ')] ?? 0, +arD)
  else if (num) {
    const dayFirst = iso(+y, +b, +a), monthFirst = iso(+y, +a, +b)
    if (dayFirst && monthFirst && dayFirst !== monthFirst) return refused('ambiguous_date')
    value = dayFirst ?? monthFirst
  }
  if (!value) return refused('invalid_date')
  return { ok: true, value: { value, start: match.index, end: match.index + match[0].length } }
}
