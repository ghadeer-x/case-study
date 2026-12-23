/**
 * Pass snapshots across the same-process boundary. Implementation errors and
 * mutable references to the live catalog stay on the host side.
 * @module
 */
import type { Result } from '#contracts/ontology_reader'

class InvalidData extends Error {}

// Contracts carry only plain objects, arrays and primitives. Preserve absence and
// explicit null independently and keep this package free of DOM dependencies.
function snapshot<T>(value: T, seen = new WeakSet<object>()): T {
  if (value && typeof value === 'object') {
    if (seen.has(value)) throw new InvalidData()
    seen.add(value)
    try {
      if (Array.isArray(value)) return value.map(item => snapshot(item, seen)) as T
      const prototype = Object.getPrototypeOf(value)
      if (prototype !== Object.prototype && prototype !== null) throw new InvalidData()
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, snapshot(item, seen)])) as T
    } finally {
      seen.delete(value)
    }
  }
  return value
}

export async function exchange<Input, Output>(
  input: Input, read: (request: Input) => Promise<Result<Output>>,
): Promise<Result<Output>> {
  try {
    return snapshot(await read(snapshot(input)))
  } catch (error) {
    return { ok: false, error: error instanceof InvalidData ? 'invalid' : 'unavailable' }
  }
}
