/**
 * Read the first amount of money at or after an offset: "SAR 75,000,000", "USD 1.5 million", "75m SAR".
 *
 * Rules:
 * - A number is money only beside a known currency code or symbol. A bare number is skipped.
 * - "$" alone could be any dollar, and two different currencies around one number disagree: both are refused.
 * - Scale words multiply exactly: "1.5 million" → "1500000".
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { asciiDigits, plainDecimal, shiftDecimal, type Parsed } from '#domain/parsers/numbers'

export type Money = Readonly<{ amount: string; currency: string }>

/** ISO 4217 codes this parser accepts. Extend the list rather than accepting any three capitals, such as "LLC". */
export const CURRENCIES = ['SAR', 'USD', 'EUR', 'GBP', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'EGP', 'JOD', 'CHF', 'JPY', 'CNY']
const SYMBOLS: Record<string, string> = { 'US$': 'USD', '€': 'EUR', '£': 'GBP' }
const AR_CURRENCIES: Readonly<Record<string, string>> = {
  'ريال سعودي': 'SAR', 'ريالا سعوديا': 'SAR', 'ريالاً سعودياً': 'SAR', 'ريالات سعودية': 'SAR', 'ر.س': 'SAR',
  'دولار أمريكي': 'USD', 'دولار امريكي': 'USD', 'دولاراً أمريكياً': 'USD', 'دولارا امريكيا': 'USD', 'دولار أميركي': 'USD',
  'درهم إماراتي': 'AED', 'درهم اماراتي': 'AED', 'درهماً إماراتياً': 'AED',
  'دينار أردني': 'JOD', 'دينار اردني': 'JOD', 'ديناراً أردنياً': 'JOD',
  'دينار كويتي': 'KWD', 'ديناراً كويتياً': 'KWD', 'د.ك': 'KWD',
  'ريال قطري': 'QAR', 'دينار بحريني': 'BHD', 'ريال عماني': 'OMR', 'جنيه مصري': 'EGP', 'يورو': 'EUR',
}
const SCALE: Record<string, number> = {
  thousand: 3, k: 3, million: 6, m: 6, mn: 6, billion: 9, bn: 9,
  'ألف': 3, 'الف': 3, 'آلاف': 3, 'الاف': 3,
  'مليون': 6, 'ملايين': 6,
  'مليار': 9, 'مليارات': 9,
}

const CODE = CURRENCIES.join('|')
const AR_CUR = Object.keys(AR_CURRENCIES).sort((a, b) => b.length - a.length).map(k => k.replace(/\./g, '\\.')).join('|')
const AR_SCALE = 'ألف|الف|آلاف|الاف|مليون|ملايين|مليار|مليارات'
const MONEY = new RegExp(
  String.raw`(?<![\w.,])(?:(US\$|[€£$]|\b(?:${CODE})\b)\s{0,2})?` +
  // Take every digit and comma, then check the grouping, so "75,00,000" is refused rather than read as 75.
  String.raw`(\d(?:[\d,]*\d)?(?:\.\d+)?)` +
  String.raw`(?:\s?(?:([Tt]housand|[Mm]illion|[Bb]illion|mn|bn|m|k)\b|(${AR_SCALE})(?=$|[\s،.;:()\-])))?` +
  String.raw`(?:\s{0,2}(?:\b(${CODE})\b|(${AR_CUR})(?=$|[\s،.;:()\-])))?(?![\d%])`,
  'g',
)

export function parseMoney(text: string, from = 0): Result<Parsed<Money>> {
  const digits = asciiDigits(text)
  MONEY.lastIndex = from
  for (let match = MONEY.exec(digits); match; match = MONEY.exec(digits)) {
    const [all, prefix, raw, enScale, arScale, enSuffix, arSuffix] = match
    const suffix = enSuffix ?? arSuffix
    if (!prefix && !suffix) continue
    const codes = new Set([prefix, suffix].filter(Boolean).map(code => SYMBOLS[code] ?? AR_CURRENCIES[code] ?? code))
    if (codes.has('$') || codes.size > 1) return refused('ambiguous_currency')
    const plain = plainDecimal(raw)
    if (!plain) return refused('invalid_number')
    const scale = enScale ?? arScale
    const amount = shiftDecimal(plain, SCALE[scale?.toLowerCase() ?? ''] ?? 0)
    return { ok: true, value: { value: { amount, currency: [...codes][0] }, start: match.index, end: match.index + all.length } }
  }
  return refused('no_match')
}
