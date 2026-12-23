/**
 * A recoverable outcome: a value, or a refusal with a stable code, the path it concerns and an optional diagnostic cause.
 *
 * Rules:
 * - Every layer uses this one shape, so a host passes results through without converting them.
 * - The code is stable and says what was refused. Words for people come from the code, never from the error.
 * @module
 */
export type AppError = { code: string; path?: string; cause?: unknown }
export type Result<T, E = AppError> = { ok: true; value: T } | { ok: false; error: E }
