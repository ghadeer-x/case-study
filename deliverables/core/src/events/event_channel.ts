/**
 * @module One client’s typed channel for committed facts. Subscribers never determine a write’s outcome.
 */
import { consoleLogger } from '../adapters/console_logger.js'
import type { Logger } from '../ports/logger.js'

const defaultLogger = consoleLogger(['a27', 'events'])

export class EventChannel<T> {
  readonly #listeners = new Set<(event: T) => void>()
  readonly #logger: Logger
  #closed = false

  constructor(logger: Logger = defaultLogger) {
    this.#logger = logger
  }

  subscribe = (listener: (event: T) => void) => {
    if (!this.#closed) this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }

  publish = (event: T) => {
    for (const listener of [...this.#listeners]) {
      try { listener(event) }
      catch (error) { this.#logger.error('Event subscriber failed', { error }) }
    }
  }

  dispose = () => {
    this.#closed = true
    this.#listeners.clear()
  }
}
