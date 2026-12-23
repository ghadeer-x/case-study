/**
 * The value types this build implements in code. A Suite declares each one's parts in its shared file, and an object
 * groups its own fields into a value of that type.
 * Rules:
 * - Activation refuses a release whose value types differ from these in name, parts or part types.
 * - A value is whole: all of its fields are filled, or none are.
 * - The class decides which part values may stand together, such as an amount with no more places than its currency.
 * @module
 */
import type { BuiltInValueTypes } from '#values/domain_types'
import { Money } from '#values/money'

export type ValueType<V> = Readonly<{
  /** Each part's field type, as the Suite declares it. */ parts: Readonly<Record<keyof V & string, string>>
  accepts(value: V): boolean
}>

export const valueTypes: { readonly [K in keyof BuiltInValueTypes]: ValueType<BuiltInValueTypes[K]> } = Object.freeze({
  money: { parts: { amount: 'decimal', currency: 'text' }, accepts: value => Money.from(value) !== undefined },
})
