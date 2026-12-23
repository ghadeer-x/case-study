/**
 * Stable failure codes for document extraction. A refusal changes no registration, proposal or record.
 * @module
 */
import type { AppError, Result } from '@a27/core/primitives'

export type ExtractionErrorCode =
  | 'invalid_context' | 'empty_context' | 'duplicate_context'
  | 'duplicate_document' | 'unknown_document'
  | 'duplicate_extractor' | 'invalid_version'
  | 'invalid_target' | 'foreign_target'
  | 'forbidden' | 'unknown_blueprint' | 'unknown_target'
  | 'invalid_span'
  | 'no_match' | 'invalid_number' | 'ambiguous_currency' | 'ambiguous_rate'
  | 'ambiguous_date' | 'invalid_date' | 'unsupported_ratio' | 'conflicting_duration'
  | 'unsupported_language' | 'rule_failed' | 'undeclared_target' | 'wrong_record' | 'invalid_candidate'
  | 'unresolved_reference' | 'undecided_review' | 'unknown_decision' | 'not_compared' | 'link_cycle'
  | 'unknown_action' | 'unknown_record' | 'save_refused'
  | 'unreadable_document' | 'library_unavailable' | 'register_unavailable' | 'invalid_source' | 'file_unavailable'

export const extractionError = (code: ExtractionErrorCode, path?: string, cause?: unknown): AppError =>
  ({ code: 'document_extraction__errors__' + code, ...(path ? { path } : {}), ...(cause === undefined ? {} : { cause }) })

export const refused = (code: ExtractionErrorCode, path?: string): Result<never> =>
  ({ ok: false, error: extractionError(code, path) })
