/**
 * Shared PII & secret detection rules, bilingual EN/AR normalization, and alias matching.
 *
 * Rules:
 * - Zero runtime dependencies; deterministic across Node, browser, and server environments.
 * - Preserves ISO dates and plain financial figures when scanning for phone numbers.
 * - Matches Arabic Alef/Teh-Marbuta/Yeh variants and preserves attached Arabic proclitics.
 * @module
 */
import type { PiiCategory } from '#domain/types'

export const MAX_RECURSION_DEPTH = 32
const ARABIC_MARKS = '[\u0640\u064B-\u065F\u0670]'
const ARABIC_MARKS_RE = /[\u0640\u064B-\u065F\u0670]/g

export const TOKEN_LITERAL = /\[(?:ORG|PERSON|IBAN|ID|EMAIL|PHONE|SECRET|FIELD)_\d+\]/g
export const TOKEN_LITERAL_EXACT = /^\[(?:ORG|PERSON|IBAN|ID|EMAIL|PHONE|SECRET|FIELD)_\d+\]$/
export const ONE_WAY_PLACEHOLDER = /^\[(?:ORG|PERSON|IBAN|ID|EMAIL|PHONE|SECRET|FIELD)\]$/
export const ESCAPE_OPEN = '⟦'
export const ESCAPE_CLOSE = '⟧'

const LEGAL_FORMS =
  /\b(?:llc|l\.l\.c\.?|ltd\.?|limited|inc\.?|corp\.?|corporation|cjsc|jsc|pjsc|co\.?|company|holdings?|plc|gmbh|sa|s\.a\.?)\b/gi
const ORG_TAIL_WORDS =
  /\b(?:commercial\s+bank|investment\s+bank|islamic\s+bank|bank|finance|trading|group|logistics)\b/gi
const ARABIC_LEGAL_FORMS =
  /(?:شركة|ذ\.م\.م\.?|ذات\s+مسؤولية\s+محدودة|مساهمة\s+مقفلة|القابضة|المحدودة)/gu

/** Exception-carrying diagnostic fields removed outside local development (DEV-STD-004 §6). */
export const EXCEPTION_LOG_FIELDS: ReadonlySet<string> = new Set([
  'cause',
  'error',
  'exception',
  'exc_info',
  'stack',
  'stack_info',
])

/** Normalized property keys whose values are always treated as sensitive regardless of shape. */
export const SENSITIVE_PROPERTY_KEYS: ReadonlyMap<string, PiiCategory> = new Map([
  ['password', 'secret'],
  ['passwd', 'secret'],
  ['passphrase', 'secret'],
  ['secret', 'secret'],
  ['clientsecret', 'secret'],
  ['token', 'secret'],
  ['accesstoken', 'secret'],
  ['refreshtoken', 'secret'],
  ['idtoken', 'secret'],
  ['apikey', 'secret'],
  ['xapikey', 'secret'],
  ['authorization', 'secret'],
  ['bearer', 'secret'],
  ['jwt', 'secret'],
  ['sessionid', 'secret'],
  ['signature', 'secret'],
  ['cookie', 'secret'],
  ['setcookie', 'secret'],
  ['privatekey', 'secret'],
  ['iban', 'iban'],
  ['accountnumber', 'iban'],
  ['creditcard', 'id'],
  ['cardnumber', 'id'],
  ['cvv', 'secret'],
  ['email', 'email'],
  ['phone', 'phone'],
  ['mobile', 'phone'],
  ['iqama', 'id'],
  ['nationalid', 'id'],
  ['ssn', 'id'],
  ['passport', 'id'],
  ['taxid', 'id'],
  ['cr', 'id'],
  ['crnumber', 'id'],
  ['dob', 'sensitive_field'],
  ['dateofbirth', 'sensitive_field'],
])

export type PatternRule =
  | Readonly<{ kind: 'whole'; category: PiiCategory; pattern: RegExp }>
  | Readonly<{ kind: 'key_value'; category: PiiCategory; pattern: RegExp }>

/**
 * Ordered structured detection rules.
 * Secrets run before IBAN/phone so opaque tokens are never misclassified as phone digits.
 */
export const PATTERN_RULES: readonly PatternRule[] = [
  // PEM private keys
  {
    kind: 'whole',
    category: 'secret',
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
  },
  // URLs with embedded user:pass credentials (redacts credential portion)
  {
    kind: 'whole',
    category: 'secret',
    pattern: /\bhttps?:\/\/[^\s/@:]+:[^\s/@]+@[^\s]+/gi,
  },
  // Inline quoted or unquoted key=value / key: value secrets (preserves key prefix, scrubs value only)
  {
    kind: 'key_value',
    category: 'secret',
    pattern:
      /\b((?:api[_-]?key|password|passwd|passphrase|secret|access[_-]?token|refresh[_-]?token|client[_-]?secret)\s*[:=]\s*)(?:(["'])([^"'\r\n]{2,})\2|()([^\s'",;{}()[\]]{4,}))/gi,
  },
  // Bearer & Basic authorization headers
  { kind: 'whole', category: 'secret', pattern: /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi },
  // JWTs (header.payload.signature)
  { kind: 'whole', category: 'secret', pattern: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  // Well-known API key prefixes (OpenAI, Stripe, GitHub, Google, AWS, Slack)
  {
    kind: 'whole',
    category: 'secret',
    pattern:
      /\b(?:(?:sk-(?:proj-|live-|test-)?|pk_(?:live|test)_|rk_(?:live|test)_)[A-Za-z0-9_-]{16,}|(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|xox[bpoa]-[0-9A-Za-z-]{10,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b/g,
  },
  // IBAN (any case; validated by ISO 13616 mod-97 checksum so UUID tails & words never false-positive)
  {
    kind: 'whole',
    category: 'iban',
    pattern: /\b[A-Za-z]{2}\d{2}(?:[\s-]?[A-Za-z0-9]{4}){2,7}(?:[\s-]?[A-Za-z0-9]{1,4})?(?![@\w])/g,
  },
  // Email
  { kind: 'whole', category: 'email', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  // Commercial registration, Iqama, National ID (English & Arabic labels, ASCII & Arabic-Indic digits)
  { kind: 'whole', category: 'id', pattern: /\b(?:CR|IQAMA|NID|ID)\s*[:#-]\s*[\d\u0660-\u0669]{7,12}\b/gi },
  {
    kind: 'whole',
    category: 'id',
    pattern: /(?<![\p{L}\p{N}])(?:(?:رقم\s+)?(?:الهوي[ةه](?:\s+الوطني[ةه])?|ال[اأإآ]قام[ةه]|[اأإآ]قام[ةه]|السجل\s+التجاري|سجل\s+تجاري))\s*[:#-]?\s*[\d\u0660-\u0669]{7,12}(?![\d\u0660-\u0669])/giu,
  },
  // Formatted 16-digit payment cards, unformatted Luhn-valid 16-digit cards, and Luhn-valid 15-digit Amex cards
  { kind: 'whole', category: 'id', pattern: /(?<!\w)\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}(?!\w)/g },
  { kind: 'whole', category: 'id', pattern: /(?<![\w.,-])(?:3[47]\d{2}[\s-]?\d{6}[\s-]?\d{5}|\d{16})(?![\w\-]|[.,]\d)/g },
  // Bare 10-digit Saudi National ID (starts with 1) or Iqama (starts with 2), ASCII or Arabic-Indic digits
  { kind: 'whole', category: 'id', pattern: /(?<![\p{L}\p{N}.,+\-])[12\u0661\u0662][\d\u0660-\u0669]{9}(?![\p{L}\p{N}\-]|[.,][\d\u0660-\u0669])/gu },
  // Phone (filtered by isPhoneCandidate to avoid ISO dates & financial figures)
  {
    kind: 'whole',
    category: 'phone',
    pattern: /(?<!\w)(?:\+[\d\u0660-\u0669]{1,3}[\s-]?)?(?:\([\d\u0660-\u0669]{2,4}\)|[\d\u0660-\u0669]{2,4})[\s-]?[\d\u0660-\u0669]{3,4}[\s-]?[\d\u0660-\u0669]{3,4}(?!\w)/g,
  },
]

/**
 * Whether a candidate is a real IBAN: a country code, check digits and 11 to 30 characters that pass the ISO 13616 mod-97
 * check. The check keeps a lookalike, such as the tail of a UUID, from being masked as an IBAN.
 */
export function isIban(candidate: string): boolean {
  const compact = candidate.replace(/[\s-]/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(compact)) return false
  const digits = (compact.slice(4) + compact.slice(0, 4)).replace(/[A-Z]/g, letter => String(letter.charCodeAt(0) - 55))
  let remainder = 0
  for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97
  return remainder === 1
}

/**
 * The longest start of a pattern match that is a real IBAN, cut only where a separator begins. A spaced pattern can run on
 * into the next word, as in `sa03 8000 … 7519 today`, so the IBAN alone is masked and the word after it stays.
 */
function longestIban(match: string): string | undefined {
  const ends = [match.length, ...[...match.matchAll(/[\s-]/g)].map(separator => separator.index).reverse()]
  return ends.map(end => match.slice(0, end)).find(isIban)
}

export function isLuhnValid(candidate: string): boolean {
  const digits = candidate.replace(/[\s-]/g, '')
  if (!/^\d{13,19}$/.test(digits)) return false
  let sum = 0
  let doubleNext = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = digits.charCodeAt(i) - 48
    if (doubleNext) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    doubleNext = !doubleNext
  }
  return sum % 10 === 0
}

export function normalizeKey(value: string): string {
  return value
    .normalize('NFKC')
    .replace(ARABIC_MARKS_RE, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function normalizePropertyKey(key: string): string {
  return key.replace(/[^A-Za-z0-9]/g, '').toLowerCase()
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function stripLegalForms(name: string): string {
  return name
    .replace(LEGAL_FORMS, ' ')
    .replace(ARABIC_LEGAL_FORMS, ' ')
    .replace(/[^\p{L}\p{N}\s&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function expandEntityAliases(
  category: PiiCategory,
  raw: string,
  extraAliases: readonly string[] = [],
): Set<string> {
  const clean = raw.trim()
  const aliases = new Set<string>(clean ? [clean] : [])
  if (category === 'org' && clean) {
    const short = stripLegalForms(clean)
    if (short.length >= 4 && short.toLowerCase() !== clean.toLowerCase()) aliases.add(short)
    const stem = short.replace(ORG_TAIL_WORDS, ' ').replace(/\s+/g, ' ').trim()
    if (stem.length >= 5 && stem.toLowerCase() !== short.toLowerCase()) aliases.add(stem)
  }
  for (const alias of extraAliases) {
    const trimmed = alias.trim()
    if (trimmed.length >= 3) aliases.add(trimmed)
  }
  return aliases
}

export function isPhoneCandidate(text: string): boolean {
  const ascii = text.replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
  const digits = ascii.replace(/\D/g, '')
  if (digits.length < 9 || digits.length > 15) return false
  // Avoid masking ISO dates (2025-12-31) or plain financial figures (75,000,000)
  if (/^\d{4}-\d{2}-\d{2}$/.test(ascii.trim())) return false
  return /[+\s()-]/.test(ascii) || /^0\d{8,}$/.test(ascii.trim())
}

export function buildAliasPattern(alias: string): RegExp {
  // Strip Arabic tatweel/diacritics from the alias itself and collapse consecutive whitespace/hyphens (ReDoS-safe).
  const collapsed = alias.trim().replace(ARABIC_MARKS_RE, '').replace(/[\s-]+/g, ' ')
  // Allow Arabic Alef/Teh-Marbuta/Yeh equivalence, optional tatweel/diacritics after Arabic letters, and flexible whitespace.
  const chars = [...collapsed]
    .map(ch => {
      if (ch === ' ') return '[\\s-]+'
      if (ch === 'ا' || ch === 'أ' || ch === 'إ' || ch === 'آ') return `[اأإآ]${ARABIC_MARKS}*`
      if (ch === 'ة' || ch === 'ه') return `[ةه]${ARABIC_MARKS}*`
      if (ch === 'ي' || ch === 'ى') return `[يى]${ARABIC_MARKS}*`
      if (/\p{Script=Arabic}/u.test(ch)) return `${escapeRegExp(ch)}${ARABIC_MARKS}*`
      return escapeRegExp(ch)
    })
    .join('')
  const isAsciiWord = /^[A-Za-z0-9]/.test(collapsed) && /[A-Za-z0-9]$/.test(collapsed)
  if (isAsciiWord) return new RegExp(`()\\b${chars}\\b`, 'giu')
  // Preserve attached single-letter Arabic proclitics (لـ، بـ، و، فـ، كـ) before an Arabic entity name.
  const isArabic = /\p{Script=Arabic}/u.test(collapsed)
  const boundary = isArabic ? `(?<![\\p{L}\\p{N}])([وبفكل]${ARABIC_MARKS}*)?` : '(?<![\\p{L}\\p{N}])()'
  return new RegExp(`${boundary}${chars}(?![\\p{L}\\p{N}])`, 'giu')
}

export function applyPatternRules(
  text: string,
  replace: (category: PiiCategory, match: string) => string,
): Readonly<{ text: string; replacements: number }> {
  let working = text
  let replacements = 0

  for (const rule of PATTERN_RULES) {
    if (rule.kind === 'key_value') {
      working = working.replace(
        rule.pattern,
        (full, prefix: string, q1: string | undefined, v1: string | undefined, q2: string | undefined, v2: string | undefined) => {
          const quote = q1 ?? q2 ?? ''
          const value = v1 ?? v2 ?? ''
          if (!value || ONE_WAY_PLACEHOLDER.test(value) || TOKEN_LITERAL_EXACT.test(value)) {
            return full
          }
          replacements++
          return `${prefix}${quote}${replace(rule.category, value)}${quote}`
        },
      )
    } else {
      working = working.replace(rule.pattern, match => {
        if (rule.category === 'phone' && !isPhoneCandidate(match)) return match
        if (rule.category === 'iban') {
          const iban = longestIban(match)
          if (!iban) return match
          replacements++
          return replace(rule.category, iban) + match.slice(iban.length)
        }
        if (rule.category === 'id' && /^[\d\s-]{15,19}$/.test(match) && !/^\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}$/.test(match)) {
          if (!isLuhnValid(match)) return match
        }
        replacements++
        return replace(rule.category, match)
      })
    }
  }

  return { text: working, replacements }
}
