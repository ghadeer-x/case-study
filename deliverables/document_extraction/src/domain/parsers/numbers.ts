/**
 * Exact decimal strings and spelled-out numbers shared by every parser.
 *
 * Rules:
 * - Never use floating point for an amount, rate or threshold. Decimals stay strings. (blueprints/facilities.yaml)
 * - Arabic-Indic digits and the Arabic thousands and decimal separators read as ASCII. One character becomes one
 *   character, so offsets do not move.
 * @module
 */
export type Parsed<T> = Readonly<{ value: T; start: number; end: number }>

export const asciiDigits = (text: string) => text
  .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) & 0xf))
  .replace(/\u066C/g, ',').replace(/\u066B/g, '.')

/** "75,000,000" → "75000000". Refuses misplaced separators such as "75,00,000". */
export function plainDecimal(raw: string): string | undefined {
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(raw)) return
  return raw.replace(/,/g, '')
}

/** Multiply a plain decimal by 10^places without rounding: ("3.25", 2) → "325", ("1.5", 6) → "1500000". */
export function shiftDecimal(value: string, places: number): string {
  const [whole, fraction = ''] = value.split('.')
  const digits = whole + fraction.padEnd(places, '0'), point = whole.length + places
  const integer = digits.slice(0, point).replace(/^0+(?=\d)/, ''), rest = digits.slice(point).replace(/0+$/, '')
  return rest ? `${integer}.${rest}` : integer
}

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }

const SCALES = ['thousand', 'million', 'billion']

export const NUMBER_WORDS = [...Object.keys(SMALL), ...Object.keys(TENS), 'hundred']

/** "sixty" → 60, "twenty-four" → 24, "one hundred and twenty" → 120. Nothing for other words. */
export function wordNumber(text: string): number | undefined {
  let total = 0, any = false
  for (const word of text.toLowerCase().split(/[\s-]+/).filter(word => word && word !== 'and')) {
    if (word in SMALL) total += SMALL[word]
    else if (word in TENS) total += TENS[word]
    else if (word === 'hundred' && any && total <= 999) total *= 100
    else return
    if (!Number.isSafeInteger(total)) return
    any = true
  }
  return any ? total : undefined
}

/** "One Hundred Twenty-Five Million" → "125000000", "120.5 million" → "120500000". Nothing for other words. */
export function wordAmount(text: string): string | undefined {
  let rest = text.trim().toLowerCase(), total = 0n, last = SCALES.length
  while (rest) {
    const scaled = /^(.*?)\b(thousand|million|billion)\b/s.exec(rest)
    const chunk = scaled ? scaled[1] : rest, scale = scaled?.[2]
    const digits = plainDecimal(chunk.trim()), words = digits === undefined ? wordNumber(chunk) : undefined
    const power = scale ? SCALES.indexOf(scale) : -1
    if (digits === undefined && words === undefined || power >= last) return
    const part = shiftDecimal(digits ?? String(words), (power + 1) * 3)
    if (part.includes('.')) return
    total += BigInt(part)
    last = power
    rest = scale ? rest.slice(chunk.length + scale.length).trim() : ''
  }
  return total > 0n ? String(total) : undefined
}
