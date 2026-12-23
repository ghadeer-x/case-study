/**
 * An amount of money: whole minor units of one currency, held as a bigint so no step rounds by accident.
 * Rules:
 * - An amount has at most its currency's decimal places, such as two for SAR and three for KWD. `of` refuses more
 *   rather than round them away.
 * - Only `times` and `allocate` round, both by MONEY_ROUNDING. A change to how they round is a new version of it.
 * - Money in two currencies never combines. There is no divide: `allocate` splits an amount so the parts add up to it.
 * - It is stored and travels as a decimal string with exactly its currency's places, beside the currency code.
 * @module
 */
import { currencyPlaces } from '#values/currency_code'
import type { CurrencyCode, MoneyValue } from '#values/domain_types'

/**
 * `times` rounds half to even: 0.125 SAR becomes 0.12 and 0.135 SAR becomes 0.14. `allocate` gives each part its
 * share rounded down, then one minor unit to each part with the largest remainder until the whole is spent, the
 * earlier part first on a tie.
 */
export const MONEY_ROUNDING = 'money.rounding@1'

const amountPattern = /^(-?)(0|[1-9]\d{0,16})(?:\.(\d{1,36}))?$/
const factorPattern = /^(-?)(0|[1-9]\d{0,16})(?:\.(\d{1,36}))?$/

/** A decimal string as an integer and the power of ten it is scaled by. */
function scaled(value: string, pattern: RegExp) {
  const match = pattern.exec(value)
  if (!match) return
  const [, sign, whole, fraction = ''] = match
  const units = BigInt(whole + fraction)
  return { units: sign ? -units : units, places: fraction.length }
}

/** n / d rounded half to even, for a positive d. */
function halfEven(n: bigint, d: bigint) {
  const negative = n < 0n
  const size = negative ? -n : n
  let quotient = size / d
  const twice = (size % d) * 2n
  if (twice > d || (twice === d && quotient % 2n === 1n)) quotient += 1n
  return negative ? -quotient : quotient
}

export class Money implements MoneyValue {
  readonly currency: CurrencyCode
  /** Whole minor units: hundredths of a riyal, thousandths of a dinar. */
  readonly minor: bigint

  private constructor(currency: CurrencyCode, minor: bigint) {
    this.currency = currency
    this.minor = minor
    Object.freeze(this)
  }

  /** The amount, or undefined for an unknown currency, a malformed amount or more places than the currency has. */
  static of(amount: unknown, currency: unknown): Money | undefined {
    const places = currencyPlaces(currency)
    if (places === undefined || typeof amount !== 'string') return
    const value = scaled(amount, amountPattern)
    if (!value || value.places > places) return
    return new Money(currency as CurrencyCode, value.units * 10n ** BigInt(places - value.places))
  }

  static from(value: MoneyValue): Money | undefined {
    return Money.of(value.amount, value.currency)
  }

  /** Whole minor units of a currency, such as 150050n for 1500.50 SAR. */
  static ofMinor(minor: bigint, currency: CurrencyCode): Money {
    if (currencyPlaces(currency) === undefined) throw new TypeError('Unknown currency ' + currency)
    return new Money(currency, minor)
  }

  static zero(currency: CurrencyCode): Money {
    return Money.ofMinor(0n, currency)
  }

  get places(): number {
    return currencyPlaces(this.currency)!
  }

  /** The decimal string with exactly the currency's places, such as `1000.50` or `-0.125`. */
  get amount(): `${number}` {
    const size = this.minor < 0n ? -this.minor : this.minor
    const digits = size.toString().padStart(this.places + 1, '0')
    const whole = this.places ? digits.slice(0, -this.places) + '.' + digits.slice(-this.places) : digits
    return (this.minor < 0n ? '-' + whole : whole) as `${number}`
  }

  sameCurrency(other: Money): boolean {
    return other.currency === this.currency
  }

  private check(other: Money) {
    if (!this.sameCurrency(other)) throw new TypeError(`Cannot combine ${this.currency} with ${other.currency}`)
  }

  plus(other: Money): Money {
    this.check(other)
    return new Money(this.currency, this.minor + other.minor)
  }

  minus(other: Money): Money {
    this.check(other)
    return new Money(this.currency, this.minor - other.minor)
  }

  negate(): Money {
    return new Money(this.currency, -this.minor)
  }

  compare(other: Money): -1 | 0 | 1 {
    this.check(other)
    return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0
  }

  equals(other: Money): boolean {
    return this.sameCurrency(other) && this.minor === other.minor
  }

  isZero(): boolean { return this.minor === 0n }
  isPositive(): boolean { return this.minor > 0n }
  isNegative(): boolean { return this.minor < 0n }

  /** The amount multiplied by an exact decimal, such as a rate of `0.035`, rounded half to even. */
  times(factor: string): Money {
    const value = scaled(factor, factorPattern)
    if (!value) throw new TypeError('Not a decimal: ' + factor)
    return new Money(this.currency, halfEven(this.minor * value.units, 10n ** BigInt(value.places)))
  }

  /**
   * Split the amount in proportion to whole-number weights. The parts always add up to the amount exactly.
   * Weights of 1, 1 and 1 split 100.00 SAR into 33.34, 33.33 and 33.33.
   */
  allocate(weights: readonly bigint[]): Money[] {
    const total = weights.reduce((sum, weight) => sum + weight, 0n)
    if (!weights.length || weights.some(weight => weight < 0n) || total === 0n) {
      throw new TypeError('Weights must be whole, not negative, and not all zero')
    }
    const negative = this.minor < 0n
    const size = negative ? -this.minor : this.minor
    const parts = weights.map(weight => ({ share: size * weight / total, remainder: size * weight % total }))
    let left = size - parts.reduce((sum, part) => sum + part.share, 0n)
    const order = parts.map((part, index) => ({ ...part, index }))
      .sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1)
    for (const { index } of order) {
      if (left === 0n) break
      parts[index].share += 1n
      left -= 1n
    }
    return parts.map(({ share }) => new Money(this.currency, negative ? -share : share))
  }

  toJSON(): MoneyValue {
    return { amount: this.amount, currency: this.currency }
  }

  toString(): string {
    return this.amount + ' ' + this.currency
  }
}
