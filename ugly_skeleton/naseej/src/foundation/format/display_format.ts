/**
 * Centralized, memoized display formatting for dates, instants, numbers, exact decimal strings,
 * money, percentages, and lists.
 *
 * Rules:
 * - Arabic defaults to Gregorian calendar (`gregory`) and Western/Latin digits (`latn`) so
 *   financial tables, KPIs, and timelines never mix Hijri/Gregorian or `٠١٢٣`/`0123`.
 * - `PlainDate` (`YYYY-MM-DD`) always formats in `timeZone: 'UTC'` so civil/contractual dates
 *   never shift across user timezones.
 * - `Instant` (epoch ms or ISO-8601) always formats in the active profile's IANA `timeZone`.
 * - Exact decimal strings (`"75000000.25"`) format via `Intl.NumberFormat.format(decimalString)`
 *   directly — zero IEEE-754 float conversion.
 * @module
 */
import { localTimeZone, type Instant, type PlainDate } from '@a27/core/primitives'

export type FormatLocale = 'en' | 'ar'

export type FormatProfile = Readonly<{
  locale: FormatLocale
  timeZone: string
  calendar: 'gregory' | 'islamic-umalqura'
  numberingSystem: 'latn' | 'arab'
}>

export interface DisplayFormat {
  readonly profile: FormatProfile
  readonly tag: string
  /** Format a timezone-less civil date (`YYYY-MM-DD`). */
  plainDate(day: PlainDate, style?: 'short' | 'medium' | 'full'): string
  /** Format a civil date range (`YYYY-MM-DD` to `YYYY-MM-DD`). */
  plainDateRange(start: PlainDate, end: PlainDate): string
  /** Format a UTC instant (ISO-8601 or epoch ms) in the profile's timezone. */
  instant(value: Instant | number, style?: 'medium' | 'short'): string
  /** Format only the wall-clock time of a UTC instant in the profile's timezone. */
  time(value: Instant | number): string
  /** Format a JS number with consistent numbering system. */
  number(value: number, options?: Readonly<{ maximumFractionDigits?: number; maximumSignificantDigits?: number }>): string
  /** Format an exact decimal string (`"75000000.00"`) without float precision loss. */
  decimal(value: string, options?: Readonly<{ minimumFractionDigits?: number; maximumFractionDigits?: number }>): string
  /** Format a ratio (0..1) as a percentage. */
  percent(ratio: number, maximumFractionDigits?: number): string
  /** Format a monetary amount (exact decimal string or number) with ISO-4217 currency code. */
  money(amount: string | number, currency: string, display?: 'code' | 'symbol'): string
  /** Format an integer minor-unit amount (e.g. halalas/cents) with ISO-4217 currency code. */
  minorMoney(minor: number, currency: string, display?: 'code' | 'symbol'): string
  /** Format a localized conjunction list. */
  list(items: readonly string[]): string
  /** Locale-aware numeric collator. */
  compare(a: string, b: string): number
}

export function defaultFormatProfile(
  locale: FormatLocale,
  timeZone: string = localTimeZone(),
  overrides?: Partial<Pick<FormatProfile, 'calendar' | 'numberingSystem'>>,
): FormatProfile {
  return {
    locale,
    timeZone,
    calendar: overrides?.calendar ?? 'gregory',
    numberingSystem: overrides?.numberingSystem ?? 'latn',
  }
}

export function bcp47Tag(profile: FormatProfile): string {
  const base = profile.locale === 'ar' ? 'ar-SA' : 'en'
  return `${base}-u-ca-${profile.calendar}-nu-${profile.numberingSystem}`
}

const cache = new Map<string, DisplayFormat>()

function parsePlainDate(day: PlainDate): number {
  return Date.parse(day.length === 10 ? day + 'T00:00:00Z' : day)
}

function parseInstant(value: Instant | number): number {
  return typeof value === 'number' ? value : Date.parse(value)
}

/** Return a memoized `DisplayFormat` for the given locale or full `FormatProfile`. */
export function displayFormat(input: FormatLocale | FormatProfile, timeZone?: string): DisplayFormat {
  const profile: FormatProfile = typeof input === 'string'
    ? defaultFormatProfile(input, timeZone)
    : input
  const key = `${profile.locale}|${profile.timeZone}|${profile.calendar}|${profile.numberingSystem}`
  const existing = cache.get(key)
  if (existing) return existing

  const tag = bcp47Tag(profile)
  const plainDates = {
    short: new Intl.DateTimeFormat(tag, { dateStyle: 'short', timeZone: 'UTC', calendar: profile.calendar }),
    medium: new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeZone: 'UTC', calendar: profile.calendar }),
    full: new Intl.DateTimeFormat(tag, { dateStyle: 'full', timeZone: 'UTC', calendar: profile.calendar }),
  }
  const instants = {
    medium: new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short', timeZone: profile.timeZone, calendar: profile.calendar }),
    short: new Intl.DateTimeFormat(tag, { dateStyle: 'short', timeStyle: 'short', timeZone: profile.timeZone, calendar: profile.calendar }),
  }
  const timeFmt = new Intl.DateTimeFormat(tag, { timeStyle: 'short', timeZone: profile.timeZone })
  const baseNum = new Intl.NumberFormat(tag)
  const wideNum = new Intl.NumberFormat(tag, { maximumFractionDigits: 20 })
  const sigNum = new Intl.NumberFormat(tag, { maximumSignificantDigits: 17 })
  const listFmt = new Intl.ListFormat(profile.locale)
  const collator = new Intl.Collator(profile.locale, { numeric: true })
  const dynamicNums = new Map<string, Intl.NumberFormat>()

  const getNum = (cacheKey: string, opts: Intl.NumberFormatOptions) => {
    let fmt = dynamicNums.get(cacheKey)
    if (!fmt) {
      fmt = new Intl.NumberFormat(tag, opts)
      dynamicNums.set(cacheKey, fmt)
    }
    return fmt
  }

  const formatter: DisplayFormat = {
    profile,
    tag,
    plainDate(day, style = 'medium') {
      const ms = parsePlainDate(day)
      return Number.isFinite(ms) ? plainDates[style].format(ms) : day
    },
    plainDateRange(start, end) {
      const a = parsePlainDate(start), b = parsePlainDate(end)
      return Number.isFinite(a) && Number.isFinite(b) ? plainDates.medium.formatRange(a, b) : `${start} – ${end}`
    },
    instant(value, style = 'medium') {
      const ms = parseInstant(value)
      return Number.isFinite(ms) && Math.abs(ms) <= 8.64e15 ? instants[style].format(ms) : String(value)
    },
    time(value) {
      const ms = parseInstant(value)
      return Number.isFinite(ms) ? timeFmt.format(ms) : String(value)
    },
    number(value, options) {
      if (!options) return baseNum.format(value)
      if (options.maximumSignificantDigits === 17 && options.maximumFractionDigits === undefined) return sigNum.format(value)
      if (options.maximumFractionDigits === 20 && options.maximumSignificantDigits === undefined) return wideNum.format(value)
      return getNum(`n:${options.maximumFractionDigits ?? ''}:${options.maximumSignificantDigits ?? ''}`, options).format(value)
    },
    decimal(value, options) {
      const trimmed = value.trim()
      if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) return value
      const fmt = !options
        ? wideNum
        : getNum(`d:${options.minimumFractionDigits ?? ''}:${options.maximumFractionDigits ?? ''}`, {
            minimumFractionDigits: options.minimumFractionDigits,
            maximumFractionDigits: options.maximumFractionDigits ?? 20,
          })
      // ES2023+ Intl.NumberFormat.prototype.format accepts decimal strings directly with zero float loss.
      return (fmt.format as (input: number | string) => string)(trimmed)
    },
    percent(ratio, maximumFractionDigits = 2) {
      return getNum(`p:${maximumFractionDigits}`, { style: 'percent', maximumFractionDigits }).format(ratio)
    },
    money(amount, currency, display = 'code') {
      const fmt = getNum(`c:${currency}:${display}`, { style: 'currency', currency, currencyDisplay: display })
      return typeof amount === 'string'
        ? (fmt.format as (input: number | string) => string)(amount.trim())
        : fmt.format(amount)
    },
    minorMoney(minor, currency, display = 'code') {
      const fmt = getNum(`c:${currency}:${display}`, { style: 'currency', currency, currencyDisplay: display })
      const digits = fmt.resolvedOptions().maximumFractionDigits ?? 2
      return fmt.format(minor / (10 ** digits))
    },
    list: items => listFmt.format(items),
    compare: (a, b) => collator.compare(a, b),
  }

  cache.set(key, formatter)
  return formatter
}
