/** Filter rules while a person builds them. Nothing reaches the table before Apply. @module */
import type { CellValue, Column } from '../base/dataset'
import { isComplete, operandCount, operators, rulesOf, type Operand, type Operator, type Rule } from '../base/criteria'
import { readText, writeValue } from '../base/value_kinds'
import type { DataTableController } from '../data_table.controller.svelte'

/** Typed values stay text until Apply, so an unfinished number is never lost. */
export interface RuleDraft {
  readonly id: string
  columnId: string
  operator: Operator
  texts: [string, string]
  choices: string[]
}
const starting: Readonly<Record<Column['kind'], Operator>> = { text: 'contains', number: 'equals', date: 'equals', choice: 'is', boolean: 'is_true', time: 'equals' }

export class FilterEditorController {
  readonly #table: DataTableController
  rules = $state<RuleDraft[]>([])
  /** Whether the person is choosing a column for a new rule. */ picking = $state(false)
  query = $state('')

  constructor(table: DataTableController) {
    this.#table = table
    this.rules = rulesOf(table.model.filter).map(rule => this.#draft(rule))
    if (table.filterColumn) this.add(table.filterColumn)
    this.picking = !this.rules.length
  }

  readonly columns = $derived.by(() => this.#table.model.arranged.filter(column =>
    column.label.toLocaleLowerCase().includes(this.query.trim().toLocaleLowerCase())))
  /** The finished rules, or nothing while one of them still misses a value. */
  readonly complete = $derived.by(() => {
    const rules = this.rules.map(draft => this.#rule(draft))
    return rules.every(rule => rule !== undefined) ? rules as Rule[] : undefined
  })

  #draft(rule: Rule): RuleDraft {
    const column = this.#table.column(rule.columnId)!, values = (Array.isArray(rule.operand) ? rule.operand : [rule.operand]) as CellValue[]
    const texts = column.kind === 'choice' ? [] : values.map(value => writeValue(column, value))
    return {
      id: rule.id, columnId: rule.columnId, operator: rule.operator, texts: [texts[0] ?? '', texts[1] ?? ''],
      choices: column.kind === 'choice' ? values.filter(value => value !== null).map(String) : [],
    }
  }

  #rule(draft: RuleDraft): Rule | undefined {
    const column = this.#table.column(draft.columnId)
    if (!column) return
    const count = operandCount(draft.operator)
    let operand: Operand = null
    if (count === 'many') operand = [...draft.choices]
    else if (count) {
      const reads = draft.texts.slice(0, count).map(text => readText(column, text, this.#table.language))
      if (reads.some(read => !read.ok)) return
      const values = reads.map(read => read.ok ? read.value : null)
      operand = count === 2 ? values : values[0]
    }
    const rule: Rule = { type: 'rule', id: draft.id, columnId: column.id, operator: draft.operator, operand }
    return isComplete(rule) ? rule : undefined
  }

  add(columnId: string) {
    const column = this.#table.column(columnId)
    if (!column) return
    this.rules.push({ id: crypto.randomUUID(), columnId, operator: starting[column.kind], texts: ['', ''], choices: [] })
    this.picking = false
    this.query = ''
  }

  /** Another kind offers other conditions, so values that no longer fit are cleared. */
  changeColumn(rule: RuleDraft, columnId: string) {
    const before = this.#table.column(rule.columnId), after = this.#table.column(columnId)
    if (!after) return
    rule.columnId = columnId
    if (before?.kind === after.kind && after.kind !== 'choice') return
    if (!operators[after.kind].includes(rule.operator)) rule.operator = starting[after.kind]
    rule.texts = ['', '']
    rule.choices = []
  }

  duplicate(rule: RuleDraft) {
    this.rules.splice(this.rules.indexOf(rule) + 1, 0, { ...$state.snapshot(rule) as RuleDraft, id: crypto.randomUUID() })
  }

  remove(rule: RuleDraft) {
    this.rules.splice(this.rules.indexOf(rule), 1)
    this.picking = !this.rules.length
  }

  apply() {
    if (!this.complete) return false
    this.#table.model.filterBy({ ...this.#table.model.filter, items: this.complete })
    return true
  }
}
