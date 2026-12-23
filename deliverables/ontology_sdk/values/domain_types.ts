/**
 * Branded domain value types generated from Suite declarations so callers cannot mix record IDs or units.
 * Optional phantom brands preserve literal string/number ergonomics while rejecting cross-type assignments.
 * @module
 */

/** A record identifier scoped to one Suite object or shared interface. */
export type RecordId<K extends string = string> = string & { readonly __record?: K }

/** An exact decimal string representing a monetary amount in major currency units. */
export type MonetaryAmount = `${number}` & { readonly __unit?: 'monetary_amount' }

/** An ISO-4217 three-letter currency code. */
export type CurrencyCode = string & { readonly __unit?: 'currency_code' }

/** An ISO-8601 calendar date (YYYY-MM-DD). */
export type CalendarDay = string & { readonly __unit?: 'date' }

/** An ISO-8601 timestamp with offset. */
export type Timestamp = string & { readonly __unit?: 'date_time' }

/** A whole percentage value. */
export type Percent = number & { readonly __unit?: 'percent' }

/** A byte count. */
export type ByteSize = number & { readonly __unit?: 'byte' }

/** A pixel dimension. */
export type PixelCount = number & { readonly __unit?: 'pixel' }

/** An amount in one currency with at most its currency's decimal places (e.g. 2 for SAR, 3 for KWD). */
export interface MoneyValue {
  amount: `${number}`
  currency: CurrencyCode
}

/** Platform-implemented structured value types available to every Suite. */
export type BuiltInValueTypes = {
  money: MoneyValue
}
