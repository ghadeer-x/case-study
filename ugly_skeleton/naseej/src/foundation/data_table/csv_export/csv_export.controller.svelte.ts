/** The choices of one export. The table itself never changes. @module */
import type { Column, Row } from '../base/dataset'
import { looksLikeFormula, writeCsv, type Delimiter } from '../base/csv'
import { downloadText } from '../base/download'
import { exportRecords, fileName, type RowScope, type ValueStyle } from './export_batch'
import type { DataTableController } from '../data_table.controller.svelte'

export class CsvExportController {
  readonly #table: DataTableController
  scope = $state<RowScope>('filtered')
  style = $state<ValueStyle>('data')
  name = $state('')
  delimiter = $state<Delimiter>(',')
  byteOrderMark = $state(false)
  protect = $state(true)
  failed = $state(false)
  #chosen = $state.raw<ReadonlySet<string>>(new Set())

  constructor(table: DataTableController) {
    this.#table = table
    this.name = table.dataset?.name ?? ''
    this.#chosen = new Set(table.model.columns.filter(column => !table.isSystem(column.id)).map(column => column.id))
    this.scope = table.model.hasCriteria ? 'filtered' : 'all'
  }

  /** The scopes that differ from all rows, each with its exact size. */
  readonly scopes = $derived.by((): readonly { scope: RowScope; count: number }[] => {
    const { model, dataset } = this.#table
    return [
      ...(model.hasCriteria ? [{ scope: 'filtered' as const, count: model.results.length }] : []),
      { scope: 'all', count: dataset?.rows.length ?? 0 },
      ...(model.selectedRows.length ? [{ scope: 'selected' as const, count: model.selectedRows.length }] : []),
      ...(model.pageCount > 1 ? [{ scope: 'page' as const, count: model.pageRows.length }] : []),
    ]
  })
  /** Visible business columns in display order, then the hidden business columns. */
  readonly choices = $derived.by((): readonly Column[] => {
    const { columns, arranged } = this.#table.model, shown = new Set(columns.map(column => column.id))
    return [...columns, ...arranged.filter(column => !shown.has(column.id))].filter(column => !this.#table.isSystem(column.id))
  })
  readonly columns = $derived(this.choices.filter(column => this.#chosen.has(column.id)))
  readonly rows = $derived.by((): readonly Row[] => {
    const { model, dataset } = this.#table
    switch (this.scope) {
      case 'filtered': return model.results
      case 'all': return model.inOrder(dataset?.rows ?? [])
      case 'selected': return model.inOrder(model.selectedRows)
      case 'page': return model.pageRows
    }
  })
  readonly empty = $derived(!this.rows.length || !this.columns.length)
  readonly fileName = $derived(fileName(this.name))

  includes(columnId: string) {
    return this.#chosen.has(columnId)
  }

  include(columnId: string, included: boolean) {
    const chosen = new Set(this.#chosen)
    if (included) chosen.add(columnId)
    else chosen.delete(columnId)
    this.#chosen = chosen
  }

  /** The header line exactly as the file will hold it. */
  readonly header = $derived.by(() => writeCsv([this.columns.map(column => ({ text: column.label }))],
    { delimiter: this.delimiter, protect: this.protect, byteOrderMark: false }))

  /** Cells that protection changes. A person sees the number before the download. */
  readonly protectedCells = $derived.by(() => !this.protect ? 0
    : exportRecords(this.columns, this.rows, this.style, this.#table.language).flat().filter(field => !field.safe && looksLikeFormula(field.text)).length)

  download() {
    if (this.empty) return false
    this.failed = false
    try {
      const records = exportRecords(this.columns, this.rows, this.style, this.#table.language)
      downloadText(this.fileName, writeCsv(records, { delimiter: this.delimiter, protect: this.protect, byteOrderMark: this.byteOrderMark }))
    } catch {
      this.failed = true
      return false
    }
    this.#table.say(this.#table.t('exported', { count: this.#table.count(this.rows.length) }))
    return true
  }
}
