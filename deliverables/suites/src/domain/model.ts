/** Source data, location-aware diagnostics and simple accessors for definition mappings. @module */
export type SuiteSource = Readonly<{ path: string, text: string }>
export type SourceLocation = Readonly<{ line: number, column: number }>
export type SuiteDiagnostic = SourceLocation & Readonly<{
  path: string, pointer: string, code: string, message: string
}>
export type SuiteResult<T> =
  | { readonly ok: true, readonly value: T }
  | { readonly ok: false, readonly errors: readonly SuiteDiagnostic[] }

export type Mapping = Readonly<Record<string, unknown>>
export type SuiteDocument = Readonly<{
  path: string
  kind: 'shared' | 'blueprint' | 'module' | 'application' | 'messages'
  name: string
  data: Mapping
}>
export type ParsedDocument = SuiteDocument & Readonly<{
  locations: Readonly<Record<string, SourceLocation>>
}>
export type Report = (document: SuiteDocument, pointer: string, code: string, message: string) => void

export function documentId(document: SuiteDocument): string {
  return document.kind + ':' + document.name
}

export function mapping(value: unknown): Mapping {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Mapping : {}
}

export function entries(value: unknown): [string, Mapping][] {
  return Object.entries(mapping(value)).map(([name, item]) => [name, mapping(item)])
}

export function list(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}

export function strings(value: unknown): string[] {
  return list(value).filter((item): item is string => typeof item === 'string')
}

/** One name or a list of them, such as a link's `target`. */
export function names(value: unknown): string[] {
  return typeof value === 'string' ? [value] : strings(value)
}

export function pointer(...parts: (string | number)[]): string {
  return parts.map(part => '/' + String(part).replaceAll('~', '~0').replaceAll('/', '~1')).join('')
}

export function diagnostic(path: string, code: string, message: string, pointer = '',
  location: SourceLocation = { line: 1, column: 1 }): SuiteDiagnostic {
  return { path, pointer, code, message, ...location }
}
