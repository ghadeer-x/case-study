/** Exact decimals kept as text. A binary number would round an amount or a ratio. @module */
const pattern = /^-?(?:0|[1-9]\d{0,16})(?:\.\d{1,36})?$/

export const isDecimal = (value: unknown): value is `${number}` => typeof value === 'string' && pattern.test(value)

/** The order of two decimals, whatever their precision: 1.5 comes after 1.25. */
export function compareDecimals(left: string, right: string) {
  if (!isDecimal(left) || !isDecimal(right)) throw new TypeError('Invalid decimal operand')
  const [a, b] = [left, right].map(value => value.split('.')[1]?.length ?? 0)
  const places = Math.max(a, b)
  const scaled = (value: string, digits: number) => BigInt(value.replace('.', '') + '0'.repeat(places - digits))
  const difference = scaled(left, a) - scaled(right, b)
  return difference < 0n ? -1 : difference > 0n ? 1 : 0
}
