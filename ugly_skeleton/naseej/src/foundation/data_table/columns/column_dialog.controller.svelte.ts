/** One column while a person names it, picks its type or edits its choices. Nothing changes before Save. @module */
import type { Choice, Column, KindId } from '../base/dataset'
import { splice } from '../base/lists'
import { choicesFrom, writeValue } from '../base/value_kinds'
import type { DataTableController, TableDialog } from '../data_table.controller.svelte'

export class ColumnDialogController {
  readonly #table: DataTableController
  readonly #target: Extract<TableDialog, { type: 'column' }>
  readonly column: Column | undefined
  label = $state('')
  kind = $state<KindId>('text')
  required = $state(false)
  choices = $state.raw<readonly Choice[]>([])

  constructor(table: DataTableController, target: Extract<TableDialog, { type: 'column' }>) {
    this.#table = table
    this.#target = target
    this.column = target.columnId === undefined ? undefined : table.column(target.columnId)
    if (!this.column) return
    this.label = this.column.label
    this.kind = this.column.kind
    this.required = this.column.required
    this.choices = this.column.choices
  }

  /** What each value becomes. Choice labels alone change no value. */
  readonly conversion = $derived.by(() => this.column && (this.kind !== this.column.kind || this.choices !== this.column.choices)
    ? this.#table.convert(this.column, this.kind, this.choices) : undefined)
  /** Rows that would hold no value in a required column. */
  readonly empties = $derived.by(() => {
    if (!this.required) return 0
    const rows = this.#table.dataset?.rows.length ?? 0
    if (!this.column) return rows
    return this.conversion ? this.conversion.empty : rows - this.#table.filledCells(this.column.id)
  })
  readonly choicesMissing = $derived(this.kind === 'choice' && (!this.choices.length || this.choices.some(choice => !choice.label.trim())))
  readonly nameProblem = $derived.by(() => !this.label.trim() ? 'nameNeeded' : this.#table.reserved(this.label) ? 'reservedName' : undefined)
  readonly ready = $derived(!this.nameProblem && !this.choicesMissing && !this.empties)

  /** Choices start from the values that the column already holds. */
  changeKind(kind: KindId) {
    this.kind = kind
    const { column } = this
    if (kind !== 'choice') this.choices = column?.choices ?? []
    else if (column?.kind === 'choice') this.choices = column.choices
    else if (column) this.choices = choicesFrom((this.#table.dataset?.rows ?? []).map(row => writeValue(column, row.cells[column.id] ?? null)))
    else this.choices = []
  }

  addChoice(at = this.choices.length) {
    this.choices = splice(this.choices, at, 0, { id: crypto.randomUUID(), label: '' })
  }

  nameChoice(id: string, label: string) {
    this.choices = this.choices.map(choice => choice.id === id ? { id, label } : choice)
  }

  removeChoice(id: string) {
    this.choices = this.choices.filter(choice => choice.id !== id)
  }

  save() {
    if (!this.ready) return false
    const { label, kind, required, choices } = this
    return this.#table.saveColumn({ label, kind, required, choices: kind === 'choice' ? choices : this.column?.choices ?? [] }, this.#target)
  }
}
