/**
 * The rows and typed columns that one table holds in memory.
 *
 * Every change returns a new dataset or explains why it cannot. A refused batch changes nothing. Unchanged rows are
 * shared between versions, so an earlier version is cheap to keep for undo.
 * @module
 */
import { splice } from './lists'

export type CellValue = string | number | boolean | null
/** `time` is a moment in milliseconds since 1970. Only a host supplies it, so no editor offers it. */
export type KindId = 'text' | 'number' | 'boolean' | 'date' | 'choice' | 'time'
/** The kinds that a person can choose. */
export const kinds: readonly KindId[] = ['text', 'number', 'boolean', 'date', 'choice']

export type Choice = Readonly<{ id: string; label: string }>
export type Column = Readonly<{ id: string; label: string; kind: KindId; required: boolean; choices: readonly Choice[] }>
export type ColumnInput = Readonly<{ label: string; kind?: KindId; required?: boolean; choices?: readonly Choice[] }>
export type Row = Readonly<{
  id: string
  cells: Readonly<Record<string, CellValue>>
  /** Metadata belongs to the host and stays with its row. New and duplicated rows receive their own on save. */
  system?: Readonly<{ createdAt?: number; createdBy?: string; createdFrom?: string; updatedAt?: number; lastEditedBy?: string }>
}>
/** Columns marked `hidden` start hidden, and Reset layout hides them again. */
export type HostTable = Readonly<{ name: string; columns: readonly (ColumnInput & { readonly id: string; readonly hidden?: boolean })[]; rows: readonly Row[] }>
/** A displayed dataset exposes lookup only. Its projected cells cannot become a batch of edits. */
export type DatasetView = Pick<Dataset, 'name' | 'rows' | 'columns' | 'column' | 'row'>
/** Values by column ID. A missing column is empty. */
export type RowInput = Readonly<Record<string, CellValue>>
export type CellEdit = Readonly<{ rowId: string; columnId: string; value: CellValue }>

export type IssueCode = 'invalid_value' | 'required' | 'missing_row' | 'missing_column' | 'last_column' | 'blank_label'
export type Issue = Readonly<{
  code: IssueCode
  /** Position in the batch, from 0. */ record?: number
  rowId?: string
  columnId?: string
}>
export type Outcome<T> = Readonly<{ ok: true; value: T } | { ok: false; issues: readonly Issue[] }>

export type ColumnChange =
  | Readonly<{ type: 'add'; column: ColumnInput; before?: string }>
  | Readonly<{ type: 'rename'; columnId: string; label: string }>
  | Readonly<{ type: 'duplicate'; columnId: string; label: string }>
  | Readonly<{ type: 'remove'; columnId: string }>
  /** The new kind with one value for every row. The dataset refuses a value that does not fit. */
  | Readonly<{ type: 'convert'; columnId: string; kind: KindId; choices: readonly Choice[]; required: boolean
      values: ReadonlyMap<string, CellValue> }>

const failed = (...issues: Issue[]): Outcome<never> => ({ ok: false, issues })
const done = <T>(value: T): Outcome<T> => ({ ok: true, value })

/** Whether text names a real calendar day as YYYY-MM-DD. */
export function isCalendarDay(text: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** Whether a value is legal for a column. Null is empty and is never zero or false. */
export function accepts(column: Column, value: CellValue): boolean {
  if (value === null) return !column.required
  switch (column.kind) {
    case 'text': return typeof value === 'string' && value !== ''
    case 'number': case 'time': return typeof value === 'number' && Number.isFinite(value)
    case 'boolean': return typeof value === 'boolean'
    case 'date': return typeof value === 'string' && isCalendarDay(value)
    case 'choice': return column.choices.some(choice => choice.id === value)
  }
}

export class Dataset {
  readonly #index: ReadonlyMap<string, number>

  private constructor(
    readonly name: string,
    readonly columns: readonly Column[],
    readonly rows: readonly Row[],
    private readonly newId: () => string,
  ) {
    this.#index = new Map(rows.map((row, position) => [row.id, position]))
  }

  /** Values are listed in column order. Every identity is created here and never read from file content. */
  static create(name: string, columns: readonly ColumnInput[], rows: readonly (readonly CellValue[])[],
      newId: () => string = () => crypto.randomUUID()): Outcome<Dataset> {
    if (!columns.length) return failed({ code: 'last_column' })
    if (columns.some(column => !column.label.trim())) return failed({ code: 'blank_label' })
    const made = columns.map(column => build(column, newId()))
    const empty = new Dataset(name, made, [], newId)
    return rows.length
      ? empty.append(rows.map(row => Object.fromEntries(made.map((column, position) => [column.id, row[position] ?? null]))))
      : done(empty)
  }

  /** Columns and rows that keep the identities of their host. The host answers for the values. */
  static hosted({ name, columns, rows }: HostTable) {
    return new Dataset(name, columns.map(column => build(column, column.id)), rows, () => crypto.randomUUID())
  }

  column(id: string) {
    return this.columns.find(column => column.id === id)
  }

  row(id: string) {
    const position = this.#index.get(id)
    return position === undefined ? undefined : this.rows[position]
  }

  /** Every problem in a batch. The import screen shows these beside its records. */
  check(rows: readonly RowInput[]): readonly Issue[] {
    return rows.flatMap((row, record) => this.columns.flatMap((column): Issue[] => {
      const value = row[column.id] ?? null
      if (accepts(column, value)) return []
      return [{ code: value === null ? 'required' : 'invalid_value', record, columnId: column.id }]
    }))
  }

  /** An empty row with a fresh identity. It joins the dataset when `insert` accepts it. */
  blank(): Row {
    return { id: this.newId(), cells: {} }
  }

  append(rows: readonly RowInput[]): Outcome<Dataset> {
    return this.insert(rows.map(cells => ({ id: this.newId(), cells })))
  }

  insert(rows: readonly Row[], after?: string): Outcome<Dataset> {
    const issues = this.check(rows.map(row => row.cells))
    if (issues.length) return failed(...issues)
    const added = rows.map(row => ({ id: row.id, cells: this.#known(row.cells) }))
    const at = after === undefined ? this.rows.length : (this.#index.get(after) ?? this.rows.length - 1) + 1
    return done(this.#with({ rows: [...this.rows.slice(0, at), ...added, ...this.rows.slice(at)] }))
  }

  /** New columns, rows and identities in place of the current ones. */
  replace(name: string, columns: readonly ColumnInput[], rows: readonly (readonly CellValue[])[]) {
    return Dataset.create(name, columns, rows, this.newId)
  }

  /** One cell, a paste or a bulk change. An edit that changes nothing returns the same dataset. */
  change(edits: readonly CellEdit[]): Outcome<Dataset> {
    const issues: Issue[] = []
    const cells = new Map<number, Record<string, CellValue>>()
    for (const { rowId, columnId, value } of edits) {
      const position = this.#index.get(rowId), column = this.column(columnId)
      if (position === undefined) issues.push({ code: 'missing_row', rowId, columnId })
      else if (!column) issues.push({ code: 'missing_column', rowId, columnId })
      else if (!accepts(column, value)) issues.push({ code: value === null ? 'required' : 'invalid_value', rowId, columnId })
      else if ((cells.get(position) ?? this.rows[position].cells)[columnId] !== value) {
        cells.set(position, { ...(cells.get(position) ?? this.rows[position].cells), [columnId]: value })
      }
    }
    if (issues.length) return failed(...issues)
    if (!cells.size) return done(this)
    const rows = this.rows.slice()
    for (const [position, next] of cells) rows[position] = { ...rows[position], cells: next }
    return done(this.#with({ rows }))
  }

  remove(rowIds: Iterable<string>): Outcome<Dataset> {
    const removed = new Set(rowIds)
    const rows = this.rows.filter(row => !removed.has(row.id))
    return done(rows.length === this.rows.length ? this : this.#with({ rows }))
  }

  duplicate(rowIds: Iterable<string>): Outcome<Dataset> {
    const copied = new Set(rowIds)
    return done(this.#with({
      rows: this.rows.flatMap(row => copied.has(row.id) ? [row, { id: this.newId(), cells: row.cells }] : [row]),
    }))
  }

  changeColumns(change: ColumnChange): Outcome<Dataset> {
    if (change.type === 'add') {
      if (!change.column.label.trim()) return failed({ code: 'blank_label' })
      const column = build(change.column, this.newId())
      if (column.required && this.rows.length) return failed({ code: 'required', columnId: column.id })
      const at = this.columns.findIndex(({ id }) => id === change.before)
      return done(this.#with({ columns: splice(this.columns, at < 0 ? this.columns.length : at, 0, column) }))
    }
    const position = this.columns.findIndex(column => column.id === change.columnId)
    const column = this.columns[position]
    if (!column) return failed({ code: 'missing_column', columnId: change.columnId })
    switch (change.type) {
      case 'rename': {
        const label = change.label.trim()
        if (!label) return failed({ code: 'blank_label', columnId: column.id })
        return done(label === column.label ? this : this.#with({ columns: splice(this.columns, position, 1, { ...column, label }) }))
      }
      case 'duplicate': {
        const copy = { ...column, id: this.newId(), label: change.label.trim() || column.label }
        return done(this.#with({
          columns: splice(this.columns, position + 1, 0, copy),
          rows: this.rows.map(row => ({ ...row, cells: { ...row.cells, [copy.id]: row.cells[column.id] ?? null } })),
        }))
      }
      case 'remove': {
        if (this.columns.length === 1) return failed({ code: 'last_column', columnId: column.id })
        return done(this.#with({
          columns: splice(this.columns, position, 1),
          rows: this.rows.map(row => {
            const { [column.id]: _removed, ...cells } = row.cells
            return { ...row, cells }
          }),
        }))
      }
      case 'convert': {
        const next = { ...column, kind: change.kind, choices: change.kind === 'choice' ? change.choices : [], required: change.required }
        const issues = this.rows.flatMap((row): Issue[] => {
          const value = change.values.get(row.id) ?? null
          return accepts(next, value) ? [] : [{ code: value === null ? 'required' : 'invalid_value', rowId: row.id, columnId: column.id }]
        })
        if (issues.length) return failed(...issues)
        return done(this.#with({
          columns: splice(this.columns, position, 1, next),
          rows: this.rows.map(row => ({ ...row, cells: { ...row.cells, [column.id]: change.values.get(row.id) ?? null } })),
        }))
      }
    }
  }

  #known(cells: RowInput): RowInput {
    return Object.fromEntries(this.columns.map(column => [column.id, cells[column.id] ?? null]))
  }

  #with(next: { columns?: readonly Column[]; rows?: readonly Row[] }) {
    return new Dataset(this.name, next.columns ?? this.columns, next.rows ?? this.rows, this.newId)
  }
}

function build(column: ColumnInput, id: string): Column {
  const kind = column.kind ?? 'text'
  return { id, label: column.label.trim(), kind, required: column.required ?? false, choices: kind === 'choice' ? column.choices ?? [] : [] }
}
