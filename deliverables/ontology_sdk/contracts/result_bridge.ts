/**
 * Canonical bidirectional adapters between `@a27/core/primitives` (`AppError` / `Result`)
 * and `@a27/ontology-sdk` (`Refused` / `Result`).
 * Replaces ad-hoc error-string converters at area and host boundaries.
 * @module
 */
import type { Issue, Refused, Result as OntologyResult } from '#contracts/ontology_reader'

/** Structural mirror of `@a27/core/primitives` `AppError` (keeps `@a27/ontology-sdk` free of runtime globals). */
export type AppErrorShape = { code: string; path?: string; cause?: unknown }
export type CoreResult<T, E = AppErrorShape> = { ok: true; value: T } | { ok: false; error: E }

const KNOWN_ISSUES = new Set<Issue>(['denied', 'unsupported', 'stale', 'unavailable', 'invalid'])

function isIssue(value: string): value is Issue {
  return KNOWN_ISSUES.has(value as Issue)
}

/** Map a structured `AppError` (e.g. `integrations__errors__stale`) to an ontology `Refused` value. */
export function appErrorToRefusal(error: AppErrorShape): Refused {
  const separator = error.code.lastIndexOf('__')
  const suffix = separator >= 0 ? error.code.slice(separator + 2) : error.code
  const issue: Issue = isIssue(suffix) ? suffix : 'unavailable'
  return { ok: false, error: issue }
}

/** Map an ontology `Refused` value to a structured `AppError`, preserving rule `reasons` on `cause`. */
export function refusalToAppError(refused: Refused, namespace = 'ontology'): AppErrorShape {
  return {
    code: `${namespace}__errors__${refused.error}`,
    ...(refused.reasons?.length ? { cause: refused.reasons } : {}),
  }
}

/** Convert a `@a27/core` `Result<T, AppError>` into an `@a27/ontology-sdk` `Result<T>`. */
export function toOntologyResult<T>(result: CoreResult<T, AppErrorShape>): OntologyResult<T> {
  return result.ok ? result : appErrorToRefusal(result.error)
}

/** Convert an `@a27/ontology-sdk` `Result<T>` into a `@a27/core` `Result<T, AppError>`. */
export function toAppResult<T>(result: OntologyResult<T>, namespace = 'ontology'): CoreResult<T, AppErrorShape> {
  return result.ok ? result : { ok: false, error: refusalToAppError(result, namespace) }
}
