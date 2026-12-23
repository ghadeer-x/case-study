/**
 * One file on its way into the table.
 *
 * The table stays as it is until a person confirms. Every change here checks the whole file again, and a newer check
 * cancels the one before it. A corrected value lives beside the file, which never changes.
 * @module
 */
import { tick } from 'svelte'
import { Dataset, type CellValue, type Column, type RowInput } from '../base/dataset'
import { decode, readCsv, writeCsv, type Delimiter, type FileProblem } from '../base/csv'
import { downloadText } from '../base/download'
import { displayValue, readText } from '../base/value_kinds'
import { fileName } from '../csv_export/export_batch'
import {
  checkRecords, correctionKey, describeColumns, mappingProblems, newColumns,
  type Destination, type ImportIssue, type MappingProblem, type SourceColumn,
} from './import_batch'
import type { DataTableController } from '../data_table.controller.svelte'

export type Operation = 'append' | 'replace'
/** The checked rows, ready to become the data. */
type Checked = Readonly<{
  issues: readonly ImportIssue[]
  /** Positions of refused records in the file body. */ rejected: readonly number[]
  valid: number
  apply: () => boolean
}>
export const PREVIEW = 20

export class CsvImportController {
  readonly #table: DataTableController
  file = $state.raw<File>()
  busy = $state<'reading' | 'checking'>()
  progress = $state(0)
  problem = $state.raw<FileProblem>()
  records = $state.raw<readonly (readonly string[])[]>([])
  delimiter = $state<Delimiter>(',')
  hasHeader = $state(true)
  operation = $state<Operation>('replace')
  sources = $state.raw<readonly SourceColumn[]>([])
  checked = $state.raw<Checked>()
  #text = ''
  #corrections = new Map<string, string>()
  #work?: AbortController

  constructor(table: DataTableController) {
    this.#table = table
    this.operation = table.data ? 'append' : 'replace'
  }

  readonly body = $derived(this.hasHeader ? this.records.slice(1) : this.records)
  readonly #target = $derived.by(() => this.operation === 'append' ? this.#table.data : undefined)
  readonly targets = $derived(this.#target?.columns ?? [])
  readonly mapping = $derived.by((): readonly MappingProblem[] => this.records.length ? mappingProblems(this.sources, this.#target) : [])
  /** Every record fits. Replace never drops a record. */
  readonly ready = $derived(!!this.checked && !this.checked.rejected.length && (this.operation === 'replace' || this.checked.valid > 0))
  /** Append may leave refused records out, when a person says so. */
  readonly validOnly = $derived(this.operation === 'append' && this.checked?.rejected.length ? this.checked.valid : 0)

  #begin(busy: 'reading' | 'checking') {
    this.#work?.abort()
    this.#work = new AbortController()
    this.busy = busy
    this.progress = 0
    this.checked = undefined
    return this.#work.signal
  }

  #end(signal: AbortSignal) {
    if (!signal.aborted) this.busy = undefined
  }

  async choose(file: File) {
    const signal = this.#begin('reading')
    this.file = file
    this.problem = undefined
    this.records = []
    this.sources = []
    let text: string | undefined
    try {
      text = decode(await file.arrayBuffer())
    } catch {
      // The browser refuses a file that moved or changed after it was chosen.
    }
    if (signal.aborted) return
    if (text === undefined) {
      this.problem = { code: 'unreadable' }
      this.busy = undefined
      return
    }
    this.#text = text
    await this.#read('')
  }

  refuse(file: File) {
    this.#work?.abort()
    this.file = file
    this.busy = undefined
    this.records = []
    this.problem = { code: 'unreadable' }
  }

  separateBy = (delimiter: Delimiter) => {
    this.delimiter = delimiter
    return this.#read(delimiter)
  }

  async #read(delimiter: Delimiter | '') {
    const signal = this.#begin('reading')
    try {
      const reading = await readCsv(this.#text, delimiter, signal, share => this.progress = share)
      if (signal.aborted) return
      this.problem = reading.ok ? undefined : reading.problem
      this.records = reading.ok ? reading.records : []
      if (!reading.ok) return
      this.delimiter = reading.delimiter
      await this.#describe()
    } catch (error) {
      if (!signal.aborted) throw error
    } finally {
      this.#end(signal)
    }
  }

  takeHeader(hasHeader: boolean) {
    this.hasHeader = hasHeader
    return this.#describe()
  }

  change(operation: Operation) {
    this.operation = operation
    return this.#describe()
  }

  #describe() {
    this.#corrections.clear()
    this.sources = describeColumns(this.records, this.hasHeader, this.#table.language,
      position => this.#table.t('unnamedColumn', { number: this.#table.count(position) }), this.#target?.columns)
    return this.check()
  }

  map(position: number, destination: Destination) {
    this.sources = this.sources.map(source => source.position === position ? { ...source, destination } : source)
    return this.check()
  }

  correct(issue: ImportIssue, text: string) {
    this.#corrections.set(correctionKey(issue.record, issue.position), text)
    return this.check()
  }

  /** Samples from the file, each with what it becomes under the chosen type when that differs. */
  samplesOf(source: SourceColumn): readonly { text: string; after?: string }[] {
    const { destination } = source, { language, t } = this.#table
    if (destination.type !== 'new' || destination.kind === 'text' || destination.kind === 'choice') return source.samples.map(text => ({ text }))
    const column = { kind: destination.kind, choices: [] }
    return source.samples.map(text => {
      const read = readText(column, text, language)
      const after = read.ok ? displayValue(column, read.value, language) : t(read.code)
      return after === text ? { text } : { text, after }
    })
  }

  async check() {
    const signal = this.#begin('checking')
    try {
      if (this.mapping.length) return
      const { body, operation } = this, name = this.file?.name.replace(/\.[^.]+$/, '') ?? ''
      const shared = {
        corrections: this.#corrections, offset: Number(this.hasHeader), language: this.#table.language, signal,
        progress: (share: number) => { this.progress = share },
      }
      if (operation === 'replace') {
        const columns = newColumns(this.sources, body)
        const fields = columns.map(({ source, column }) => ({
          position: source.position, label: source.label,
          column: { kind: column.kind, choices: column.choices ?? [], required: false },
        }))
        const result = await checkRecords<readonly CellValue[]>(body, { ...shared, fields, build: values => [...values] })
        this.#offer(signal, result, () => {
          const made = Dataset.create(name || this.#table.t('untitled'), columns.map(({ column }) => column), result.valid)
          if (made.ok) this.#table.replaceData(made.value)
          return made.ok
        })
      } else {
        const fields = this.sources.flatMap(({ position, label, destination }) => {
          const column: Column | undefined = destination.type === 'column' ? this.#table.data?.column(destination.columnId) : undefined
          return column ? [{ position, label, column }] : []
        })
        const result = await checkRecords<RowInput>(body, {
          ...shared, fields, build: values => Object.fromEntries(fields.map((field, at) => [field.column.id, values[at]])),
        })
        this.#offer(signal, result, () => {
          const grown = this.#table.sourceData?.append(result.valid)
          if (grown?.ok) this.#table.appendData(grown.value)
          return !!grown?.ok
        })
      }
    } catch (error) {
      if (!signal.aborted) throw error
    } finally {
      this.#end(signal)
    }
  }

  #offer(signal: AbortSignal, { valid, issues, rejected }: { valid: readonly unknown[]; issues: ImportIssue[]; rejected: number[] }, apply: () => boolean) {
    if (!signal.aborted) this.checked = { valid: valid.length, issues, rejected, apply }
  }

  /** Apply the batch once and report it, with any new rows that the current criteria hide. */
  confirm(validOnly = false) {
    const { checked } = this, table = this.#table
    if (!checked || !(validOnly ? this.validOnly : this.ready)) return false
    const known = new Set(table.data?.rows.map(row => row.id))
    if (!checked.apply()) return false
    void tick().then(() => {
      const shown = table.model.results.filter(row => !known.has(row.id)).length, hidden = checked.valid - shown
      table.say([
        table.t('imported', { count: table.count(checked.valid) }),
        ...(checked.rejected.length ? [table.t('skippedRows', { count: table.count(checked.rejected.length) })] : []),
        ...(hidden ? [table.t('importedHidden', { count: table.count(hidden) })] : []),
      ].join(' '))
    })
    return true
  }

  /** The refused records as they are in the file, each with its reasons. */
  downloadRejected() {
    const { checked, body } = this, { t } = this.#table
    if (!checked) return
    const byRecord = new Map<number, string[]>()
    for (const issue of checked.issues) {
      const reason = `${issue.label}: ${this.#table.why(issue.code)}`
      byRecord.set(issue.record, [...(byRecord.get(issue.record) ?? []), reason])
    }
    const offset = 1 + Number(this.hasHeader)
    downloadText(fileName((this.file?.name.replace(/\.[^.]+$/, '') ?? '') + '-rejected'), writeCsv([
      [...this.sources.map(source => ({ text: source.label })), { text: t('recordNumber') }, { text: t('reason') }],
      ...checked.rejected.map(index => [
        ...body[index].map(text => ({ text })), { text: String(index + offset), safe: true },
        { text: (byRecord.get(index + offset) ?? []).join('; ') },
      ]),
    ], { delimiter: this.delimiter, protect: true, byteOrderMark: true }))
  }

  dispose() {
    this.#work?.abort()
  }
}
