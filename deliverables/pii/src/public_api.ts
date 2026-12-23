/**
 * Public API of `@a27/pii` — dynamic in-transit PII and secret scrubbing for AI payloads and logs.
 * @module
 */
export { PiiVault } from '#domain/pii_vault'
export { PiiScrubber, scrubLogEntry, scrubText, scrubValue } from '#domain/pii_scrubber'
export { EXCEPTION_LOG_FIELDS, SENSITIVE_PROPERTY_KEYS } from '#domain/patterns'
export {
  CATEGORY_PREFIX,
  type LogEntryInput,
  type MaskTextOptions,
  type MaskTextResult,
  type PiiCategory,
  type PiiScrubSummary,
  type PiiTokenEntry,
  type ScrubbedLogEntry,
  type ScrubLogOptions,
} from '#domain/types'
