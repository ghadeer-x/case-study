/**
 * Explicit temporal primitives separating UTC Instants from timezone-less civil PlainDates.
 *
 * Rules:
 * - Every `Instant` is stored in canonical fixed-width UTC ISO-8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`)
 *   so Dexie string indexes and Postgres `timestamptz` agree on chronological order.
 * - Every `PlainDate` is a timezone-less calendar day (`YYYY-MM-DD`, Postgres `date`).
 * - Business dates ("today", "as of") always resolve in an explicit IANA timezone via `civilDateIn`,
 *   never via host timezone-offset arithmetic.
 * @module
 */

/** Canonical fixed-width UTC ISO-8601 timestamp (`YYYY-MM-DDTHH:mm:ss.sssZ`). */
export type Instant = string

/** Timezone-less civil/contractual calendar date (`YYYY-MM-DD`). */
export type PlainDate = string

export interface Clock {
  /** Epoch milliseconds. */
  now(): number
  /** Current moment as canonical UTC ISO-8601. */
  instant(): Instant
  /** Civil calendar date (`YYYY-MM-DD`) in the given IANA timezone. */
  today(timeZone: string): PlainDate
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>()

function dayFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dayFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    dayFormatters.set(timeZone, formatter)
  }
  return formatter
}

/** Normalize an ISO-8601 instant (with any offset) or epoch ms to canonical fixed-width UTC (`...Z`). */
export function normalizeInstant(value: string | number): Instant {
  const ms = typeof value === 'number' ? value : Date.parse(value)
  if (!Number.isFinite(ms)) throw new RangeError(`clock__errors__invalid_instant: ${String(value)}`)
  return new Date(ms).toISOString()
}

/** Resolve the civil calendar date (`YYYY-MM-DD`) of an instant in an explicit IANA timezone. */
export function civilDateIn(instant: number | string, timeZone: string): PlainDate {
  const ms = typeof instant === 'number' ? instant : Date.parse(instant)
  if (!Number.isFinite(ms)) throw new RangeError(`clock__errors__invalid_instant: ${String(instant)}`)
  return dayFormatter(timeZone).format(ms)
}

/** Host runtime's IANA timezone, falling back to `'UTC'`. */
export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function systemClock(now: () => number = Date.now): Clock {
  return {
    now,
    instant: () => normalizeInstant(now()),
    today: timeZone => civilDateIn(now(), timeZone),
  }
}
