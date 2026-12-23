/**
 * Intent-bound client idempotency key holder.
 *
 * Rules:
 * - Retrying the exact same submission (after a timeout or transient error) reuses the same `requestId`.
 * - Changing any field in the intent payload automatically rotates to a fresh `requestId`.
 * - Calling `reset()` after a successful commit ensures a subsequent intentional repeat gets a new key.
 * @module
 */
import { hashRequest } from './idempotency.js'

export class RetryKey {
  #hash?: string
  #key?: string

  /** Return the stable `requestId` for this intent payload, rotating when the payload changes. */
  for(intent: unknown, next: () => string = () => crypto.randomUUID()): string {
    const hash = hashRequest(intent)
    if (this.#hash !== hash || !this.#key) {
      this.#hash = hash
      this.#key = next()
    }
    return this.#key
  }

  /** Clear the cached key after a confirmed commit or form cancellation. */
  reset(): void {
    this.#hash = undefined
    this.#key = undefined
  }
}
