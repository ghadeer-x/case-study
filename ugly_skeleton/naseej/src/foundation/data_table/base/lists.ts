/** Copies of a list with one part changed. @module */

/** Replace `count` items from `at` with the given ones. */
export function splice<T>(list: readonly T[], at: number, count: number, ...items: readonly T[]): T[] {
  return [...list.slice(0, at), ...items, ...list.slice(at + count)]
}
