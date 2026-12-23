/**
 * Irreversible one-way PII & secret scrubber for logs, diagnostics, and telemetry in transit.
 *
 * Rules:
 * - Never stores a reverse lookup map of raw PII or secrets; scrubbed output cannot be unmasked.
 * - Shares the same structured PII/secret rules and bilingual EN/AR matching as `PiiVault`.
 * - Handles circular references, `Error` instances, and sensitive property keys without mutating inputs.
 * - Enforces DEV-STD-004 §6 log privacy rules in `scrubLogEntry`: removes exception fields and
 *   non-primitive objects outside local development, replaces removed message placeholders with
 *   `[removed]`, and scrubs PII & credentials in all modes.
 * @module
 */
import {
  applyPatternRules,
  buildAliasPattern,
  EXCEPTION_LOG_FIELDS,
  expandEntityAliases,
  MAX_RECURSION_DEPTH,
  normalizeKey,
  normalizePropertyKey,
  SENSITIVE_PROPERTY_KEYS,
} from '#domain/patterns'
import {
  CATEGORY_PREFIX,
  type LogEntryInput,
  type PiiCategory,
  type ScrubbedLogEntry,
  type ScrubLogOptions,
} from '#domain/types'

const TEMPLATE_PLACEHOLDER = /\{([A-Za-z0-9_.-]+)\}/g

function placeholderFor(category: PiiCategory): string {
  return `[${CATEGORY_PREFIX[category]}]`
}

function isFlatLogPrimitive(value: unknown): value is string | number | boolean | null {
  return value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

function replaceRemovedPlaceholders(message: string, removedKeys: ReadonlySet<string>): string {
  if (removedKeys.size === 0) return message
  return message.replace(TEMPLATE_PLACEHOLDER, (full, key: string) =>
    removedKeys.has(key) ? '[removed]' : full,
  )
}

const MAX_SCRUBBER_ENTITIES = 10_000

export class PiiScrubber {
  readonly #entities: { category: PiiCategory; alias: string; pattern: RegExp }[] = []
  readonly #seenAliases = new Set<string>()
  readonly #maxEntities: number
  #sorted = true

  constructor(options: Readonly<{ maxEntities?: number }> = {}) {
    this.#maxEntities = Math.max(1, options.maxEntities ?? MAX_SCRUBBER_ENTITIES)
  }

  /**
   * Register a known entity (e.g. an organization or person name) for irreversible scrubbing.
   * Only compiled matching patterns are kept — no unmaskable raw lookup table exists.
   */
  register(category: PiiCategory, raw: string, extraAliases: readonly string[] = []): void {
    const aliases = expandEntityAliases(category, raw, extraAliases)
    for (const alias of aliases) {
      if (this.#entities.length >= this.#maxEntities) break
      if (alias.length < 3) continue
      const dedupeKey = `${category}:${normalizeKey(alias)}`
      if (this.#seenAliases.has(dedupeKey)) continue
      this.#seenAliases.add(dedupeKey)
      this.#entities.push({ category, alias, pattern: buildAliasPattern(alias) })
      this.#sorted = false
    }
  }

  /** Irreversibly scrub structured PII, secrets, and registered entities from a string. */
  scrubText(text: string): string {
    let working = applyPatternRules(text, category => placeholderFor(category)).text

    if (this.#entities.length > 0) {
      if (!this.#sorted) {
        this.#entities.sort((a, b) => b.alias.length - a.alias.length)
        this.#sorted = true
      }
      for (const entity of this.#entities) {
        entity.pattern.lastIndex = 0
        working = working.replace(entity.pattern, (_match, prefix = '') => `${prefix}${placeholderFor(entity.category)}`)
      }
    }

    return working
  }

  /** Recursively scrub any value without mutating the input; handles sensitive keys, Errors, and cycles. */
  scrubValue(value: unknown): unknown {
    return this.#scrubUnknown(value, new WeakSet())
  }

  /**
   * Scrub a structured diagnostic log entry according to DEV-STD-004 §6.
   *
   * - Outside `development: true`, strips exception fields (`cause`, `error`, `exception`, `exc_info`,
   *   `stack`, `stack_info`) and non-primitive objects/collections, and replaces removed `{key}`
   *   placeholders in `message` with `[removed]`.
   * - In all modes, scrubs PII, credentials, and sensitive property keys without mutating inputs.
   */
  scrubLogEntry(entry: LogEntryInput, options: ScrubLogOptions = {}): ScrubbedLogEntry {
    const development = options.development === true
    const rawProps = entry.properties ?? {}
    const scrubbedProps: Record<string, unknown> = {}
    const removedKeys = new Set<string>()

    for (const [key, value] of Object.entries(rawProps)) {
      if (value === undefined) continue

      const normalizedKey = normalizePropertyKey(key)
      const sensitiveCategory = SENSITIVE_PROPERTY_KEYS.get(normalizedKey)
      if (sensitiveCategory) {
        scrubbedProps[key] = placeholderFor(sensitiveCategory)
        continue
      }

      if (!development) {
        if (EXCEPTION_LOG_FIELDS.has(key)) {
          removedKeys.add(key)
          continue
        }
        if (!isFlatLogPrimitive(value)) {
          removedKeys.add(key)
          continue
        }
        scrubbedProps[key] = typeof value === 'string' ? this.scrubText(value) : value
        continue
      }

      // Local development console: keep Error shape for stack inspection while still scrubbing PII/secrets without mutating the original.
      if (EXCEPTION_LOG_FIELDS.has(key) && value instanceof Error) {
        scrubbedProps[key] = this.#scrubErrorInstance(value, new WeakSet())
        continue
      }
      scrubbedProps[key] = this.scrubValue(value)
    }

    const messageWithRemovals = replaceRemovedPlaceholders(entry.message, removedKeys)
    return {
      message: this.scrubText(messageWithRemovals),
      properties: scrubbedProps,
    }
  }

  /** Clear registered entity matchers. */
  clear(): void {
    this.#entities.length = 0
    this.#seenAliases.clear()
    this.#sorted = true
  }

  #scrubErrorInstance(error: Error, seen: WeakSet<object>, depth = 0): Error {
    seen.add(error)
    const cloned = new Error(this.scrubText(error.message))
    cloned.name = error.name
    if (error.stack) cloned.stack = this.scrubText(error.stack)
    if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
      ;(cloned as { code?: string }).code = (error as { code: string }).code
    }
    if ('cause' in error && error.cause !== undefined && !seen.has(error.cause as object)) {
      if (depth >= MAX_RECURSION_DEPTH) {
        ;(cloned as { cause?: unknown }).cause = '[MaxDepth]'
      } else {
        ;(cloned as { cause?: unknown }).cause = error.cause instanceof Error
          ? this.#scrubErrorInstance(error.cause, seen, depth + 1)
          : this.#scrubUnknown(error.cause, seen, depth + 1)
      }
    }
    seen.delete(error)
    return cloned
  }

  #scrubUnknown(value: unknown, seen: WeakSet<object>, depth = 0): unknown {
    if (typeof value === 'string') return this.scrubText(value)
    if (value === null || typeof value !== 'object') return value
    if (depth >= MAX_RECURSION_DEPTH) return '[MaxDepth]'
    if (seen.has(value)) return '[Circular]'
    seen.add(value)

    if (value instanceof Error) {
      const scrubbedError: Record<string, unknown> = {
        name: value.name,
        message: this.scrubText(value.message),
      }
      if ('code' in value && typeof (value as { code?: unknown }).code === 'string') {
        scrubbedError.code = (value as { code: string }).code
      }
      seen.delete(value)
      return scrubbedError
    }

    if (value instanceof Date) {
      seen.delete(value)
      return value.toISOString()
    }

    if (value instanceof URL) {
      seen.delete(value)
      const safe = new URL(value.toString())
      if (safe.username) safe.username = '[SECRET]'
      if (safe.password) safe.password = '[SECRET]'
      return this.scrubText(safe.toString())
    }

    if (value instanceof Map) {
      const mapped = Object.fromEntries([...value.entries()].map(([k, v]) => {
        const key = String(k)
        const sensitiveCategory = SENSITIVE_PROPERTY_KEYS.get(normalizePropertyKey(key))
        return [key, sensitiveCategory && v != null ? placeholderFor(sensitiveCategory) : this.#scrubUnknown(v, seen, depth + 1)]
      }))
      seen.delete(value)
      return mapped
    }

    if (value instanceof Set) {
      const mapped = [...value.values()].map(item => this.#scrubUnknown(item, seen, depth + 1))
      seen.delete(value)
      return mapped
    }

    if (typeof Headers !== 'undefined' && value instanceof Headers) {
      const copy: Record<string, unknown> = {}
      value.forEach((v, k) => {
        const sensitiveCategory = SENSITIVE_PROPERTY_KEYS.get(normalizePropertyKey(k))
        copy[k] = sensitiveCategory ? placeholderFor(sensitiveCategory) : this.scrubText(v)
      })
      seen.delete(value)
      return copy
    }

    if (ArrayBuffer.isView(value)) {
      seen.delete(value)
      return `[Binary:${value.byteLength}B]`
    }

    if (Array.isArray(value)) {
      const mapped = value.map(item => this.#scrubUnknown(item, seen, depth + 1))
      seen.delete(value)
      return mapped
    }

    const copy: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      const sensitiveCategory = SENSITIVE_PROPERTY_KEYS.get(normalizePropertyKey(k))
      if (sensitiveCategory && v !== undefined && v !== null) {
        copy[k] = placeholderFor(sensitiveCategory)
      } else {
        copy[k] = this.#scrubUnknown(v, seen, depth + 1)
      }
    }
    seen.delete(value)
    return copy
  }
}

const DEFAULT_SCRUBBER = new PiiScrubber()

/** Irreversibly scrub structured PII and secrets from a string. */
export function scrubText(text: string): string {
  return DEFAULT_SCRUBBER.scrubText(text)
}

/** Recursively scrub structured PII, secrets, sensitive keys, Errors, and circular refs from a value. */
export function scrubValue(value: unknown): unknown {
  return DEFAULT_SCRUBBER.scrubValue(value)
}

/** Scrub a diagnostic log entry according to DEV-STD-004 §6 privacy rules. */
export function scrubLogEntry(entry: LogEntryInput, options: ScrubLogOptions = {}): ScrubbedLogEntry {
  return DEFAULT_SCRUBBER.scrubLogEntry(entry, options)
}
