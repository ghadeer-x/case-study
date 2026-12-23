/**
 * Shared types and constants for dynamic in-transit PII and secret scrubbing.
 * @module
 */

export type PiiCategory =
  | 'org'
  | 'person'
  | 'iban'
  | 'id'
  | 'email'
  | 'phone'
  | 'secret'
  | 'sensitive_field'

export const CATEGORY_PREFIX: Readonly<Record<PiiCategory, string>> = {
  org: 'ORG',
  person: 'PERSON',
  iban: 'IBAN',
  id: 'ID',
  email: 'EMAIL',
  phone: 'PHONE',
  secret: 'SECRET',
  sensitive_field: 'FIELD',
}

export type PiiTokenEntry = Readonly<{
  category: PiiCategory
  token: string
  raw: string
  aliases: readonly string[]
}>

export type PiiScrubSummary = Readonly<{
  totalTokens: number
  byCategory: Readonly<Partial<Record<PiiCategory, number>>>
  tokens: readonly Readonly<{ category: PiiCategory; token: string }>[]
}>

export type MaskTextOptions = Readonly<{
  /** Neutralize untrusted literal tokens such as `[ORG_1]` before masking. */
  escapeLiterals?: boolean
}>

export type MaskTextResult = Readonly<{
  masked: string
  replacements: number
  escapedTokens: number
}>

export type ScrubLogOptions = Readonly<{
  /**
   * Permit raw exception fields (`cause`, `error`, `stack`, etc.) and nested objects for local
   * development diagnostics only. PII and credentials are still scrubbed in all modes.
   * Defaults to `false`.
   */
  development?: boolean
}>

export type LogEntryInput = Readonly<{
  message: string
  properties?: Readonly<Record<string, unknown>>
}>

export type ScrubbedLogEntry = Readonly<{
  message: string
  properties: Readonly<Record<string, unknown>>
}>
