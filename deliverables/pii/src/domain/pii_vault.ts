/**
 * Ephemeral in-memory reversible PII & entity tokenizer (PIIBlock-style) for AI/API transit.
 *
 * Rules:
 * - Lives strictly in volatile memory; never persists to IndexedDB, localStorage, or logs.
 * - Deterministic within a session: the same normalized entity always maps to the same token.
 * - Longest-match wins so full legal names mask before shorter substrings.
 * - Neutralizes user-typed literal tokens (e.g. `[ORG_1]`) so untrusted input cannot spoof vault entries.
 * - Local browser execution simulates the server scrubbing gateway and never protects against device control.
 * @module
 */
import {
  applyPatternRules,
  buildAliasPattern,
  ESCAPE_CLOSE,
  ESCAPE_OPEN,
  expandEntityAliases,
  MAX_RECURSION_DEPTH,
  normalizeKey,
  normalizePropertyKey,
  ONE_WAY_PLACEHOLDER,
  SENSITIVE_PROPERTY_KEYS,
  TOKEN_LITERAL,
  TOKEN_LITERAL_EXACT,
} from '#domain/patterns'
import {
  CATEGORY_PREFIX,
  type MaskTextOptions,
  type MaskTextResult,
  type PiiCategory,
  type PiiScrubSummary,
  type PiiTokenEntry,
} from '#domain/types'

const MAX_VAULT_ENTRIES = 10_000
const UNMASK_OR_UNESCAPE = new RegExp(
  `${TOKEN_LITERAL.source}|${ESCAPE_OPEN}([^${ESCAPE_CLOSE}]+)${ESCAPE_CLOSE}`,
  'g',
)

export class PiiVault {
  readonly #byKey = new Map<string, { category: PiiCategory; token: string; raw: string; aliases: Set<string>; derived: Set<string> }>()
  readonly #byToken = new Map<string, { category: PiiCategory; raw: string }>()
  readonly #counters = new Map<PiiCategory, number>()
  readonly #compiled = new Map<string, RegExp>()
  readonly #aliasOwners = new Map<string, Set<string>>()

  #patternFor(alias: string): RegExp {
    let pattern = this.#compiled.get(alias)
    if (!pattern) {
      pattern = buildAliasPattern(alias)
      this.#compiled.set(alias, pattern)
    }
    return pattern
  }

  #trackAliases(token: string, aliases: Iterable<string>) {
    for (const alias of aliases) {
      const normalized = normalizeKey(alias)
      if (!normalized) continue
      const owners = this.#aliasOwners.get(normalized) ?? new Set<string>()
      owners.add(token)
      this.#aliasOwners.set(normalized, owners)
    }
  }

  /**
   * Register a known sensitive value (e.g. a Directory organization or person) and return its session token.
   * Secrets are strictly irreversible: they are redacted one-way to `[SECRET]` and never stored in the vault.
   */
  register(category: PiiCategory, raw: string, extraAliases: readonly string[] = []): string {
    const clean = raw.trim()
    if (!clean) return clean
    if (category === 'secret') return '[SECRET]'
    const key = `${category}:${normalizeKey(clean)}`
    const existing = this.#byKey.get(key)
    if (existing) {
      existing.aliases.add(clean)
      for (const alias of extraAliases) {
        if (alias.trim().length >= 3) existing.aliases.add(alias.trim())
      }
      this.#trackAliases(existing.token, existing.aliases)
      return existing.token
    }
    if (this.#byKey.size >= MAX_VAULT_ENTRIES) return `[${CATEGORY_PREFIX[category]}]`
    const next = (this.#counters.get(category) ?? 0) + 1
    this.#counters.set(category, next)
    const token = `[${CATEGORY_PREFIX[category]}_${next}]`
    const explicit = new Set<string>([clean, ...extraAliases.map(a => a.trim()).filter(a => a.length >= 3)])
    const allAliases = expandEntityAliases(category, clean, extraAliases)
    const derived = new Set<string>([...allAliases].filter(a => !explicit.has(a)))
    this.#byKey.set(key, { category, token, raw: clean, aliases: allAliases, derived })
    this.#byToken.set(token, { category, raw: clean })
    this.#trackAliases(token, allAliases)
    return token
  }

  /** Replace literal vault-like tokens typed by an untrusted caller so they cannot forge real tokens. */
  escapeLiteralTokens(text: string): Readonly<{ text: string; escapedCount: number }> {
    let escapedCount = 0
    const escaped = text.replace(new RegExp(TOKEN_LITERAL.source, 'g'), match => {
      escapedCount++
      return `${ESCAPE_OPEN}${match.slice(1, -1)}${ESCAPE_CLOSE}`
    })
    return { text: escaped, escapedCount }
  }

  /** Mask structured PII, secrets, and known entities in text. Escapes literal forged tokens by default. */
  maskText(text: string, options: MaskTextOptions = {}): MaskTextResult {
    let working = text
    let escapedTokens = 0
    if (options.escapeLiterals !== false) {
      const escaped = this.escapeLiteralTokens(working)
      working = escaped.text
      escapedTokens = escaped.escapedCount
    }

    // 1. Mask structured secrets & PII patterns first (secrets redact one-way to [SECRET])
    const patterned = applyPatternRules(working, (category, match) => this.register(category, match))
    working = patterned.text
    let replacements = patterned.replacements

    // 2. Mask registered entities (longest alias first; skip ambiguous derived stems shared by multiple entities)
    const candidates: { alias: string; token: string }[] = []
    for (const entry of this.#byKey.values()) {
      for (const alias of entry.aliases) {
        if (alias.length < 3) continue
        if (entry.derived.has(alias)) {
          const owners = this.#aliasOwners.get(normalizeKey(alias))
          if (owners && owners.size > 1) continue
        }
        candidates.push({ alias, token: entry.token })
      }
    }
    candidates.sort((a, b) => b.alias.length - a.alias.length)

    for (const { alias, token } of candidates) {
      const pattern = this.#patternFor(alias)
      pattern.lastIndex = 0
      working = working.replace(pattern, (_match, prefix = '') => {
        replacements++
        return `${prefix}${token}`
      })
    }

    return { masked: working, replacements, escapedTokens }
  }

  /** Restore authorized tokens back to local values in a single pass so escaped literals cannot spoof tokens. */
  unmaskText(text: string): string {
    return text.replace(UNMASK_OR_UNESCAPE, (match, escapedInner?: string) => {
      if (escapedInner !== undefined) return `[${escapedInner}]`
      return this.#byToken.get(match)?.raw ?? match
    })
  }

  /** Recursively mask all string values inside a JSON-compatible payload without mutating inputs. */
  maskValue<T>(value: T): T {
    return this.#transformValue(value, 'mask', new WeakSet()) as T
  }

  /** Recursively unmask all string values inside a JSON-compatible payload without mutating inputs. */
  unmaskValue<T>(value: T): T {
    return this.#transformValue(value, 'unmask', new WeakSet()) as T
  }

  /** Return any registered raw sensitive strings or structured PII/secret patterns that appear unmasked. */
  findLeaks(text: string): readonly string[] {
    const leaks = new Set<string>()
    for (const entry of this.#byKey.values()) {
      for (const alias of entry.aliases) {
        if (alias.length < 3) continue
        if (entry.derived.has(alias) && (this.#aliasOwners.get(normalizeKey(alias))?.size ?? 0) > 1) continue
        const pattern = this.#patternFor(alias)
        pattern.lastIndex = 0
        if (pattern.test(text)) {
          leaks.add(entry.token)
          break
        }
      }
    }
    applyPatternRules(text, category => {
      leaks.add(`[${CATEGORY_PREFIX[category]}]`)
      return `[${CATEGORY_PREFIX[category]}]`
    })
    return [...leaks]
  }

  /** Safe summary containing only categories and opaque tokens (never raw values). */
  summary(): PiiScrubSummary {
    const byCategory: Partial<Record<PiiCategory, number>> = {}
    const tokens: { category: PiiCategory; token: string }[] = []
    for (const entry of this.#byKey.values()) {
      byCategory[entry.category] = (byCategory[entry.category] ?? 0) + 1
      tokens.push({ category: entry.category, token: entry.token })
    }
    return { totalTokens: tokens.length, byCategory, tokens }
  }

  /** Local-only entries for the explicit user-triggered Privacy Inspector reveal (never includes secrets). */
  entries(): readonly PiiTokenEntry[] {
    return [...this.#byKey.values()].map(entry => ({
      category: entry.category,
      token: entry.token,
      raw: entry.raw,
      aliases: [...entry.aliases],
    }))
  }

  /** Wipe all ephemeral token mappings and compiled patterns from memory. */
  clear(): void {
    this.#byKey.clear()
    this.#byToken.clear()
    this.#counters.clear()
    this.#compiled.clear()
    this.#aliasOwners.clear()
  }

  dispose(): void {
    this.clear()
  }

  #maskSensitiveValue(category: PiiCategory, value: unknown, seen: WeakSet<object>, depth = 0): unknown {
    if (value === null || value === undefined) return value
    if (category === 'secret') return '[SECRET]'
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (!trimmed) return value
      if (TOKEN_LITERAL_EXACT.test(trimmed) || ONE_WAY_PLACEHOLDER.test(trimmed)) return value
      return this.register(category, trimmed)
    }
    if (typeof value === 'number') {
      return this.register(category, String(value))
    }
    if (typeof value !== 'object') return value
    if (depth >= MAX_RECURSION_DEPTH) return '[MaxDepth]'
    if (seen.has(value)) return '[Circular]'
    seen.add(value)
    if (Array.isArray(value)) {
      const mapped = value.map(item => this.#maskSensitiveValue(category, item, seen, depth + 1))
      seen.delete(value)
      return mapped
    }
    const copy: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      copy[k] = this.#maskSensitiveValue(category, v, seen, depth + 1)
    }
    seen.delete(value)
    return copy
  }

  #transformValue(value: unknown, mode: 'mask' | 'unmask', seen: WeakSet<object>, depth = 0): unknown {
    if (typeof value === 'string') {
      return mode === 'mask' ? this.maskText(value).masked : this.unmaskText(value)
    }
    if (value === null || typeof value !== 'object') return value
    if (depth >= MAX_RECURSION_DEPTH) return '[MaxDepth]'
    if (seen.has(value)) return '[Circular]'
    seen.add(value)
    if (Array.isArray(value)) {
      const mapped = value.map(item => this.#transformValue(item, mode, seen, depth + 1))
      seen.delete(value)
      return mapped
    }
    const copy: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      if (mode === 'mask') {
        const sensitiveCategory = SENSITIVE_PROPERTY_KEYS.get(normalizePropertyKey(k))
        if (sensitiveCategory && v !== undefined && v !== null) {
          copy[k] = this.#maskSensitiveValue(sensitiveCategory, v, seen, depth + 1)
          continue
        }
      }
      copy[k] = this.#transformValue(v, mode, seen, depth + 1)
    }
    seen.delete(value)
    return copy
  }
}
