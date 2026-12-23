/** Match file columns to table columns and check every record before anything changes. @module */
import type { CellValue, Column, ColumnInput, Dataset, KindId, RowInput } from '../base/dataset'
import { choicesFrom, fold, readText, suggestKind, type Language, type ReadCode } from '../base/value_kinds'

/** Where one file column goes: a new column of a kind, a column of the table, or nowhere. */
export type Destination =
  | Readonly<{ type: 'new'; kind: KindId }>
  | Readonly<{ type: 'column'; columnId: string }>
  | Readonly<{ type: 'skip' }>
export type SourceColumn = Readonly<{
  /** Position in the file, from 0. Labels can repeat. */ position: number
  /** The header, or nothing when it is blank or missing. */ header: string
  label: string
  duplicate: boolean
  samples: readonly string[]
  suggestion?: KindId
  destination: Destination
}>
export type ImportIssue = Readonly<{
  /** Record number in the file, from 1, with the header counted. */ record: number
  position: number
  label: string
  text: string
  code: ReadCode | 'required'
}>
export type ImportCheck = Readonly<{
  valid: readonly (readonly CellValue[])[] | readonly RowInput[]
  invalid: number
  issues: readonly ImportIssue[]
}>
/** Problems in the mapping itself. They block confirmation. */
export type MappingProblem = Readonly<
  | { code: 'nothing_mapped' }
  | { code: 'same_destination'; columnId: string }
  | { code: 'required_unmapped'; columnId: string }>

const SAMPLES = 3

/** Describe each file column. Labels that repeat or are blank get their position, so none is lost. */
export function describeColumns(records: readonly (readonly string[])[], hasHeader: boolean, language: Language,
    numbered: (position: number) => string, target?: readonly Column[]): SourceColumn[] {
  const header = hasHeader ? records[0] : undefined, body = hasHeader ? records.slice(1) : records
  const names = (records[0] ?? []).map((_, position) => header?.[position].trim() ?? '')
  const counts = new Map<string, number>()
  for (const name of names) counts.set(fold(name), (counts.get(fold(name)) ?? 0) + 1)
  return names.map((name, position) => {
    const duplicate = name !== '' && counts.get(fold(name))! > 1
    const texts = body.map(record => record[position])
    const label = !name ? numbered(position + 1) : duplicate ? `${name} (${position + 1})` : name
    return {
      position, header: name, label, duplicate,
      samples: texts.filter(text => text.trim()).slice(0, SAMPLES),
      suggestion: suggestKind(texts, language),
      destination: target ? matchColumn(name, duplicate, position, hasHeader, target) : { type: 'new', kind: 'text' },
    }
  })
}

/** Only a label that names one column on both sides is matched. The person maps the rest. */
function matchColumn(name: string, duplicate: boolean, position: number, hasHeader: boolean, columns: readonly Column[]): Destination {
  if (!hasHeader) return columns[position] ? { type: 'column', columnId: columns[position].id } : { type: 'skip' }
  const matches = duplicate ? [] : columns.filter(column => fold(column.label) === fold(name))
  return matches.length === 1 ? { type: 'column', columnId: matches[0].id } : { type: 'skip' }
}

export function mappingProblems(sources: readonly SourceColumn[], target?: Dataset): MappingProblem[] {
  const mapped = sources.filter(source => source.destination.type !== 'skip')
  if (!mapped.length) return [{ code: 'nothing_mapped' }]
  if (!target) return []
  const used = sources.flatMap(({ destination }) => destination.type === 'column' ? [destination.columnId] : [])
  const repeated = new Set(used.filter((id, position) => used.indexOf(id) !== position))
  return [
    ...[...repeated].map((columnId): MappingProblem => ({ code: 'same_destination', columnId })),
    ...target.columns.filter(column => column.required && !used.includes(column.id))
      .map((column): MappingProblem => ({ code: 'required_unmapped', columnId: column.id })),
  ]
}

/** The new columns a file creates, in file order. Choices come from the values. */
export function newColumns(sources: readonly SourceColumn[], body: readonly (readonly string[])[]) {
  return sources.flatMap((source): { source: SourceColumn; column: ColumnInput & { kind: KindId } }[] => {
    if (source.destination.type !== 'new') return []
    const { kind } = source.destination
    const choices = kind === 'choice' ? choicesFrom(body.map(record => record[source.position])) : []
    return [{ source, column: { label: source.label, kind, choices } }]
  })
}

export const correctionKey = (record: number, position: number) => record + ':' + position

/** Rows between two pauses. The page can paint and a person can cancel there. */
const SLICE = 2000

/** Read every mapped field. One bad value refuses its whole row and names the field. */
export async function checkRecords<Output>(body: readonly (readonly string[])[], options: {
  fields: readonly Readonly<{ position: number; label: string; column: Pick<Column, 'kind' | 'choices' | 'required'> }>[]
  build: (values: readonly CellValue[]) => Output
  /** Replacement text by `correctionKey`. The file stays as it was. */ corrections: ReadonlyMap<string, string>
  /** 1 when the file has a header, so record numbers match the file. */ offset: number
  language: Language
  signal: AbortSignal
  progress?: (share: number) => void
}) {
  const valid: Output[] = [], issues: ImportIssue[] = [], rejected: number[] = []
  for (let index = 0; index < body.length; index++) {
    if (index && index % SLICE === 0) {
      options.progress?.(index / body.length)
      await new Promise(resolve => setTimeout(resolve))
      options.signal.throwIfAborted()
    }
    const record = index + 1 + options.offset, found = issues.length
    const values = options.fields.map(({ position, label, column }) => {
      const text = options.corrections.get(correctionKey(record, position)) ?? body[index][position]
      const read = readText(column, text, options.language)
      if (!read.ok) issues.push({ record, position, label, text, code: read.code })
      else if (read.value === null && column.required) issues.push({ record, position, label, text, code: 'required' })
      return read.ok ? read.value : null
    })
    if (issues.length === found) valid.push(options.build(values))
    else rejected.push(index)
  }
  return { valid, issues, rejected }
}
