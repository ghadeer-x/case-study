/**
 * One table for one session: its data, its arrangement and its open controls.
 *
 * With a `host` option the host supplies every row with `receive`, and a person can only read, find, arrange and copy them.
 * With `ownColumns` a person can also add columns of their own and edit, undo and remove them. They stay when the host
 * sends new rows, and a new `receive` clears the undo history.
 * Otherwise the following applies.
 * The table owns its rows in memory. It writes nothing to disk and sends nothing over the network. Every change to the
 * data is one step in the timeline, so one undo reverses one edit, paste or import.
 * @module
 */
import { tick } from 'svelte'
import { Dataset, type CellValue, type Choice, type Column, type DatasetView, type HostTable, type KindId, type Outcome, type Row } from './base/dataset'
import { operandCount, type Group, type Operand, type Operator, type Rule } from './base/criteria'
import type { CellId, EditMode, GridActions } from './base/data_table.primitive'
import { TableModel, type SystemVisibility } from './base/table_model.svelte'
import { advance, redo, startTimeline, undo, type Timeline } from './base/timeline'
import { displayValue, formatsOf, readText, writeValue, type Language, type Read } from './base/value_kinds'
import type { TextKey, Translate } from './labels'
import { cellsToText, type CellBounds, type ReorderMessage } from '../../vendor/ui_sdk/index'

export type Panel = 'filter' | 'sort' | 'settings'
export type TableDialog =
  | Readonly<{ type: 'import'; file?: File }>
  | Readonly<{ type: 'export' }>
  | Readonly<{ type: 'column'; columnId?: string; beside?: string; side?: 'before' | 'after' }>
  | Readonly<{ type: 'remove_column'; columnId: string }>
  | Readonly<{ type: 'remove_rows'; rowIds: readonly string[] }>
  | Readonly<{ type: 'clear' }>
/** What the mounted grid can do for the table. */
export interface GridView {
  /** True while the editor holds input that the dataset does not contain yet. */ editing(): boolean
  goTo(cell: CellId, editing?: boolean): Promise<boolean>
  /** Close the open editor, or return false when its text needs attention. */ settle(): boolean
  cancelEdit(): void
  /** Return to the active cell, or to the first one. */ focus(): void
  focusHeader(columnId: string): void
  focusEdge(columnId: string): void
  /** The width that shows every value of a column on this page. */ measure(columnId: string): number
}
export interface ColumnForm {
  label: string
  kind: KindId
  required: boolean
  choices: readonly Choice[]
}
type ReadCode = Extract<Read, { ok: false }>['code'] | 'required'

type TableOptions = {
  /** Translate supplied example labels without replacing user text or resetting edit history. */
  localize?: (table: HostTable) => HostTable
  /** Return only the read-only columns, with distinct IDs and one row per input row in the same order. */
  system?: (table: HostTable) => HostTable
  /** Read and save the displayed system property IDs for this view. */
  visibility?: SystemVisibility
  /** A name or ID reserved for a system property in any supported language. */
  reserved?: (label: string) => boolean
  /** Looks up the table's texts. */ t: Translate
  /** The active language, such as `en` or `ar`. */ locale: () => string
  /** The host supplies read-only rows. `open` runs when a person presses Enter on a cell or presses it twice. */
  host?: { open?: (cell: CellId) => void; /** A person can add, edit and undo columns of their own. */ ownColumns?: boolean }
}

const NOTICE_TIME = 6000
export const kindText = { text: 'kindText', number: 'kindNumber', boolean: 'kindBoolean', date: 'kindDate', choice: 'kindChoice', time: 'kindTime' } as const satisfies Record<KindId, TextKey>

export class DataTableController implements GridActions {
  readonly t: Translate
  readonly model: TableModel
  readonly #options: TableOptions
  /** Whether the rows belong to the host. Every control that changes data is then absent. */ readonly readOnly: boolean
  /** Whether a person can add columns of their own to the host's rows. */ readonly ownColumns: boolean
  #hostColumns = $state.raw<ReadonlySet<string>>(new Set())
  /** The row that holds the active cell. */ activeRow = $state<string>()
  readonly #open?: (cell: CellId) => void
  #timeline = $state.raw<Timeline<Dataset | undefined>>(startTimeline(undefined))
  #grid?: GridView
  #noticeTimer?: ReturnType<typeof setTimeout>
  /** Business values before translation. Only these enter the undo timeline and host saves. */
  get sourceData() { return this.#timeline.current }

  /** Business columns and cells in the active language. */
  readonly data = $derived.by(() => {
    const current = this.sourceData
    if (!current || !this.#options.localize) return current
    const shown = this.#options.localize(current)
    return shown === current ? current : Dataset.hosted(shown)
  })
  readonly #system = $derived.by(() => this.data && this.#options.system?.(this.data))
  /** All projected properties participate in filters, sorts and charts, even while hidden. */
  readonly dataset = $derived.by((): DatasetView | undefined => {
    const data = this.data, system = this.#system
    if (!data || !system?.columns.length) return data
    const columns = [...data.columns, ...system.columns]
    if (new Set(columns.map(column => column.id)).size !== columns.length || system.rows.length !== data.rows.length) {
      throw new Error('Invalid system property projection')
    }
    const rows = data.rows.map((row, index) => {
      const projected = system.rows[index]
      if (projected.id !== row.id) throw new Error('System properties belong to a different row')
      return { ...row, cells: { ...projected.cells, ...row.cells } }
    })
    return Dataset.hosted({ name: data.name, columns, rows })
  })
  readonly language = $derived.by((): Language => ({ locale: this.#options.locale(), yes: this.t('yes'), no: this.t('no') }))

  /** Counts every change, so undo controls know when to look again. */ version = $state(0)
  /** A new row that has not joined the data yet. */ draft = $state.raw<Row>()
  /** Required columns that the new row still misses. */ missing = $state.raw<ReadonlySet<string>>(new Set())
  /** Why the open editor cannot close. */ problem = $state.raw<CellId & { message: string }>()
  panel = $state<Panel>()
  /** The column that a header shortcut filters. */ filterColumn = $state<string>()
  dialog = $state.raw<TableDialog>()
  menuColumn = $state<string>()
  searching = $state(false)
  minimized = $state(false)
  maximized = $state(false)
  locked = $state(false)
  notice = $state('')

  /** Create it inside an effect root. */
  constructor(options: TableOptions) {
    const { t, host, visibility } = options
    this.#options = options
    this.readOnly = !!host
    this.ownColumns = !!host?.ownColumns
    this.#open = host?.open
    this.t = t
    this.model = new TableModel(() => this.dataset, () => this.language, !host, visibility)
  }

  // Data ---------------------------------------------------------------------------------------------------------------

  #apply(next: Dataset | undefined, place?: Parameters<TableModel['follow']>[1]) {
    const timeline = advance(this.#timeline, next)
    if (timeline === this.#timeline) return
    this.#timeline = timeline
    this.#follow(place)
    this.version++
  }

  readonly history = {
    can: (direction: 'undo' | 'redo') => !!(direction === 'undo' ? this.#timeline.past : this.#timeline.future).length,
    apply: (direction: 'undo' | 'redo') => {
      const timeline = (direction === 'undo' ? undo : redo)(this.#timeline)
      if (!timeline) return 'unavailable' as const
      this.#grid?.cancelEdit()
      this.discardDraft()
      this.#timeline = timeline
      this.#follow()
      this.version++
      return 'applied' as const
    },
  }

  /** Show the host's rows. The arrangement stays while its columns do. This is never an undo step. */
  receive(table: HostTable) {
    const previous = this.data
    const own = this.ownColumns && previous ? previous.columns.filter(column => !this.#hostColumns.has(column.id)) : []
    this.#hostColumns = new Set(table.columns.map(column => column.id))
    this.model.hiddenAtStart = new Set(table.columns.flatMap(column => column.hidden ? [column.id] : []))
    const rows = own.length ? table.rows.map(row => ({
      ...row, cells: { ...row.cells, ...Object.fromEntries(own.map(column => [column.id, previous?.row(row.id)?.cells[column.id] ?? null])) },
    })) : table.rows
    const next = Dataset.hosted({ name: table.name, columns: [...table.columns, ...own], rows })
    this.#timeline = startTimeline(next)
    this.#follow()
    this.version++
  }

  #follow(place?: Parameters<TableModel['follow']>[1]) {
    this.model.follow(this.dataset, place, this.#system?.columns.map(column => column.id))
  }

  isSystem(id: string) {
    return this.#system?.columns.some(column => column.id === id) ?? false
  }

  reserved(label: string) {
    return this.#options.reserved?.(label.trim()) ?? false
  }

  /** The file becomes the data. Undo brings the previous rows back. */
  replaceData(dataset: Dataset) {
    this.discardDraft()
    this.#apply(dataset)
    this.model.resetLayout(true)
  }

  /** Back to the empty screen. Undo brings the data back. */
  clearData() {
    this.discardDraft()
    this.#apply(undefined)
  }

  appendData(dataset: Dataset) {
    this.#apply(dataset)
  }

  count = (number: number) => formatsOf(this.language.locale).number.format(number)
  /** Tell a person what happened, on screen and to a screen reader. */
  say = (text: string) => {
    this.notice = text
    clearTimeout(this.#noticeTimer)
    this.#noticeTimer = setTimeout(() => this.notice = '', NOTICE_TIME)
  }
  why = (code: ReadCode) => this.t(code === 'required' ? 'required_value' : code)

  column(id: string) {
    return this.dataset?.column(id)
  }

  valueOf({ rowId, columnId }: CellId): CellValue {
    const row = rowId === this.draft?.id ? this.draft : this.dataset?.row(rowId)
    return row?.cells[columnId] ?? null
  }

  display(column: Column, value: CellValue) {
    return displayValue(column, value, this.language)
  }

  // Grid ---------------------------------------------------------------------------------------------------------------

  connect(grid: GridView) {
    this.#grid = grid
    return () => {
      if (this.#grid === grid) this.#grid = undefined
    }
  }

  get hasDraft() { return !!(this.draft || this.problem || this.dialog || this.#grid?.editing()) }
  get addsColumns() { return !!this.dataset && !this.locked && (!this.readOnly || this.ownColumns) }

  /** Whether a person can edit, rename and remove the column. */
  ownsColumn(columnId: string) {
    return !!this.data?.column(columnId) && (!this.readOnly || this.ownColumns && !this.#hostColumns.has(columnId))
  }

  opened = (cell: CellId) => this.#open?.(cell)

  mode = ({ columnId }: CellId): EditMode => {
    if (!this.ownsColumn(columnId)) return 'none'
    const column = this.column(columnId)
    return !column ? 'none' : column.kind === 'boolean' ? 'toggle' : 'text'
  }

  text = (cell: CellId) => {
    const column = this.column(cell.columnId)
    return column ? writeValue(column, this.valueOf(cell)) : ''
  }

  commit = (cell: CellId, text: string) => {
    const column = this.data?.column(cell.columnId)
    if (!column) return false
    const read = readText(column, text, this.language)
    if (read.ok) return this.put(cell, read.value)
    this.problem = { ...cell, message: this.why(read.code) }
    return false
  }

  canceled = () => {
    this.problem = undefined
  }

  /** Store one value. The new row keeps it until the row is complete. */
  put(cell: CellId, value: CellValue) {
    if (!this.ownsColumn(cell.columnId)) return false
    if (this.draft?.id === cell.rowId) {
      this.draft = { ...this.draft, cells: { ...this.draft.cells, [cell.columnId]: value } }
      if (value !== null) this.missing = new Set([...this.missing].filter(id => id !== cell.columnId))
      this.problem = undefined
      return true
    }
    if (this.valueOf(cell) === value) {
      this.problem = undefined
      return true
    }
    const outcome = this.sourceData?.change([{ ...cell, value }])
    if (!outcome?.ok) {
      this.problem = { ...cell, message: this.why('required') }
      return false
    }
    this.problem = undefined
    this.#apply(outcome.value)
    this.#explainHidden(cell.rowId, 'rowLeft')
    return true
  }

  #explainHidden(rowId: string, reason: 'rowLeft' | 'newRowHidden') {
    if (!this.model.hasCriteria) return
    void tick().then(() => {
      if (!this.model.results.some(row => row.id === rowId)) this.say(this.t(reason))
    })
  }

  toggle = (cell: CellId) => {
    this.put(cell, this.valueOf(cell) !== true)
  }

  clear = (chosen: readonly CellId[]) => {
    const cells = chosen.filter(cell => this.ownsColumn(cell.columnId))
    if (!cells.length) return
    const inDraft = cells.filter(cell => cell.rowId === this.draft?.id)
    for (const cell of inDraft) this.put(cell, null)
    const edits = cells.filter(cell => cell.rowId !== this.draft?.id).map(cell => ({ ...cell, value: null }))
    if (edits.length) this.#change(edits, count => this.t('changedCells', { count }))
  }

  #change(edits: readonly (CellId & { value: CellValue })[], done: (count: string) => string) {
    const outcome = this.sourceData?.change(edits.filter(edit => edit.value !== this.valueOf(edit)))
    if (!outcome) return
    if (outcome.ok) {
      this.#apply(outcome.value)
      this.say(done(this.count(edits.length)))
    } else this.#refuse(outcome.issues[0], '', 'required')
  }

  #refuse(cell: { rowId?: string; columnId?: string }, value: string, code: ReadCode) {
    const row = this.model.results.findIndex(item => item.id === cell.rowId) + 1
    this.say(this.t('pasteRefused', {
      column: this.column(cell.columnId ?? '')?.label ?? '', row: this.count(row), value, reason: this.why(code),
    }))
  }

  copied = (cells: number) => this.say(this.t('copied', { count: this.count(cells) }))

  /** All values or none. A value that does not fit is named with its place, and nothing moves sideways. */
  paste = (at: CellId, values: readonly (readonly string[])[], onto: readonly (readonly CellId[])[]) => {
    const targets = this.#targets(at, values, onto)
    if (targets?.some(({ cell }) => !this.ownsColumn(cell.columnId))) return
    if (!targets) {
      this.say(this.t('pasteTooLarge'))
      return
    }
    const edits: (CellId & { value: CellValue })[] = []
    for (const { cell, text } of targets) {
      const column = this.column(cell.columnId)!, read = readText(column, text, this.language)
      if (!read.ok || read.value === null && column.required) {
        this.#refuse(cell, text, read.ok ? 'required' : read.code)
        return
      }
      edits.push({ ...cell, value: read.value })
    }
    if (at.rowId !== this.draft?.id) this.#change(edits, count => this.t('changedCells', { count }))
    else for (const { value, ...cell } of edits) this.put(cell, value)
  }

  #targets(at: CellId, values: readonly (readonly string[])[], onto: readonly (readonly CellId[])[]) {
    if (values.length === 1 && values[0].length === 1) return onto.flat().map(cell => ({ cell, text: values[0][0] }))
    const rows = at.rowId === this.draft?.id ? [this.draft] : this.model.results, columns = this.model.columns
    const top = rows.findIndex(row => row.id === at.rowId), left = columns.findIndex(column => column.id === at.columnId)
    if (top < 0 || left < 0 || top + values.length > rows.length || values.some(line => left + line.length > columns.length)) return
    return values.flatMap((line, down) => line.map((text, across) =>
      ({ cell: { rowId: rows[top + down].id, columnId: columns[left + across].id }, text })))
  }

  sort = (columnId: string, add = false) => {
    if (this.#grid && !this.#grid.settle()) return
    this.model.cycleSort(columnId, add)
    const sort = this.model.sortOf(columnId)
    this.say(this.t('columnSorted', {
      column: this.column(columnId)?.label ?? '',
      direction: this.t(!sort ? 'unsorted' : sort.descending ? 'descending' : 'ascending'),
    }))
  }

  openMenu = (columnId: string) => {
    if (!this.#grid || this.#grid.settle()) this.menuColumn = columnId
  }

  select = (rowIds: readonly string[]) => {
    const { draft } = this
    this.model.select(draft ? rowIds.filter(id => id !== draft.id) : rowIds)
  }
  selectPage = () => this.model.togglePage()
  reorder = (columnIds: readonly string[]) => this.model.arrange(columnIds)
  resize = (columnId: string, width: number) => this.model.resize(columnId, width)
  drawn = () => tick()
  reveal = (rowId: string) => this.model.reveal(rowId)

  rangeText = (bounds: CellBounds) => this.t('rangeSize', {
    rows: this.count(bounds.bottom - bounds.top + 1), columns: this.count(bounds.right - bounds.left + 1),
  })
  moveText = ({ key, position, total }: ReorderMessage) => this.t('columnMoved', {
    column: this.column(key)?.label ?? '', position: this.count(position), total: this.count(total),
  })
  widthText = (columnId: string, width: number) => this.t('columnWidth', {
    column: this.column(columnId)?.label ?? '', width: this.count(width),
  })

  // Rows ---------------------------------------------------------------------------------------------------------------

  /** Start one new row and edit its first cell. A row that still misses a value keeps the place. */
  addRow = () => {
    if (!this.data || this.readOnly || this.#grid && !this.#grid.settle()) return
    this.settleDraft()
    this.draft ??= this.data.blank()
    const first = [...this.missing][0] ?? this.model.columns.find(column => this.ownsColumn(column.id))?.id ?? this.data.columns[0].id
    this.model.setHidden(first, false)
    void this.#grid?.goTo({ rowId: this.draft.id, columnId: first }, true)
  }

  /** An empty row disappears, a complete one joins the data, and an incomplete one stays with its reasons. */
  settleDraft = () => {
    const { draft, sourceData: dataset } = this
    if (!draft || !dataset || this.problem?.rowId === draft.id) return
    if (Object.values(draft.cells).every(value => value === null)) {
      this.discardDraft()
      return
    }
    const outcome = dataset.insert([draft])
    if (!outcome.ok) {
      this.missing = new Set(outcome.issues.flatMap(issue => issue.columnId ?? []))
      return
    }
    this.discardDraft()
    this.#apply(outcome.value)
    this.#explainHidden(draft.id, 'newRowHidden')
  }

  discardDraft = () => {
    if (this.problem?.rowId === this.draft?.id) this.problem = undefined
    this.draft = undefined
    this.missing = new Set()
  }

  entered = (cell: CellId | undefined) => {
    this.activeRow = cell?.rowId
    if (this.draft && cell?.rowId !== this.draft.id) this.settleDraft()
  }
  left = () => this.settleDraft()

  duplicateRows = () => {
    if (!this.readOnly) this.#keep(this.sourceData?.duplicate(this.model.selected))
  }

  removeRows = (rowIds: readonly string[]) => {
    if (!this.readOnly) this.#keep(this.sourceData?.remove(rowIds))
  }

  #keep(outcome: Outcome<Dataset> | undefined) {
    if (outcome?.ok) this.#apply(outcome.value)
    return !!outcome?.ok
  }

  /** Selected rows in sort order with the visible columns, hidden rows included. */
  copyRows = async () => {
    const ordered = this.model.inOrder(this.model.selectedRows)
    const text = cellsToText(ordered.map(row => this.model.columns.map(column => writeValue(column, row.cells[column.id] ?? null))))
    await navigator.clipboard.writeText(text)
    this.copied(ordered.length * this.model.columns.length)
  }

  // Columns ------------------------------------------------------------------------------------------------------------

  addColumn = () => {
    this.dialog = { type: 'column' }
  }

  /** What each value becomes under another kind. Nothing changes until a person confirms. */
  convert(column: Column, kind: KindId, choices: readonly Choice[]) {
    const values = new Map<string, CellValue>(), failures: string[] = [], samples: { before: string; after: string }[] = []
    let empty = 0
    for (const row of this.data?.rows ?? []) {
      const cell = row.cells[column.id] ?? null, text = writeValue(column, cell)
      const read: Read = column.kind === 'choice' && kind === 'choice'
        ? cell === null || choices.some(choice => choice.id === cell) ? { ok: true, value: cell } : { ok: false, code: 'not_a_choice' }
        : kind === column.kind && kind !== 'choice' ? { ok: true, value: cell } : readText({ kind, choices }, text, this.language)
      const value = read.ok ? read.value : null
      values.set(row.id, value)
      if (!read.ok) failures.push(text)
      if (value === null) empty++
      if (cell !== null && samples.length < 3) samples.push({ before: text, after: displayValue({ kind, choices }, value, this.language) })
    }
    return { values, failures, samples, empty }
  }

  /** Create or change one column as a single undo step. The caller has already shown what will be cleared. */
  saveColumn(form: ColumnForm, target: Extract<TableDialog, { type: 'column' }>) {
    if (this.reserved(form.label) || target.columnId !== undefined && !this.ownsColumn(target.columnId)) return false
    const dataset = this.sourceData
    if (!dataset) {
      const created = Dataset.create(this.t('untitled'), [form], [])
      return this.#keep(created)
    }
    if (target.columnId === undefined) {
      const outcome = dataset.changeColumns({ type: 'add', column: form, before: target.side === 'before' ? target.beside : undefined })
      if (!outcome.ok) return false
      const added = outcome.value.columns.find(column => !dataset.column(column.id))!
      this.#apply(outcome.value, target.beside && target.side ? { columnId: added.id, beside: target.beside, side: target.side } : undefined)
      return true
    }
    const column = this.data?.column(target.columnId)
    if (!column) return false
    const label = form.label === column.label ? dataset.column(column.id)!.label : form.label
    const renamed = dataset.changeColumns({ type: 'rename', columnId: column.id, label })
    if (!renamed.ok) return false
    const untouched = form.kind === column.kind && form.required === column.required && form.choices === column.choices
    if (untouched) return this.#keep(renamed)
    return this.#keep(renamed.value.changeColumns({
      type: 'convert', columnId: column.id, kind: form.kind, choices: form.choices, required: form.required,
      values: this.convert(column, form.kind, form.choices).values,
    }))
  }

  duplicateColumn(columnId: string) {
    const column = this.data?.column(columnId)
    if (column && this.addsColumns && !this.reserved(column.label)) {
      this.#keep(this.sourceData?.changeColumns({ type: 'duplicate', columnId, label: column.label }))
    }
  }

  /** Ask first when the column holds values. */
  requestColumnRemoval(columnId: string) {
    if (!this.ownsColumn(columnId)) return
    if (this.filledCells(columnId)) this.dialog = { type: 'remove_column', columnId }
    else this.removeColumn(columnId)
  }

  filledCells(columnId: string) {
    return this.data?.rows.filter(row => (row.cells[columnId] ?? null) !== null).length ?? 0
  }

  removeColumn(columnId: string) {
    if (this.ownsColumn(columnId)) this.#keep(this.sourceData?.changeColumns({ type: 'remove', columnId }))
  }

  fitColumn(columnId: string) {
    if (this.#grid) this.model.resize(columnId, this.#grid.measure(columnId))
  }

  focusGrid = () => void tick().then(() => this.#grid?.focus())
  focusHeader = (columnId: string) => this.#grid?.focusHeader(columnId)
  resizeByKeyboard = (columnId: string) => this.#grid?.focusEdge(columnId)
  focusCell = (cell: CellId) => this.#grid?.goTo(cell)

  // Criteria -----------------------------------------------------------------------------------------------------------

  conditionText(column: Column, operator: Operator) {
    const dates = { equals: 'opOn', less: 'opBefore', at_most: 'opUntil', greater: 'opAfter', at_least: 'opFrom' } as const
    const names = {
      equals: 'opEquals', differs: 'opDiffers', contains: 'opContains', excludes: 'opExcludes', starts: 'opStarts', ends: 'opEnds',
      less: 'opLess', at_most: 'opAtMost', greater: 'opGreater', at_least: 'opAtLeast', between: 'opBetween', is: 'opIs', is_not: 'opIsNot',
      is_true: 'opIsTrue', is_false: 'opIsFalse', empty: 'opEmpty', filled: 'opFilled',
    } as const satisfies Record<Operator, TextKey>
    return this.t((column.kind === 'date' || column.kind === 'time') && operator in dates ? dates[operator as keyof typeof dates] : names[operator])
  }

  ruleText(rule: Rule) {
    const column = this.column(rule.columnId)
    if (!column) return ''
    return this.t('ruleText', {
      column: column.label, condition: this.conditionText(column, rule.operator), value: this.#operandText(column, rule.operator, rule.operand),
    }).trim()
  }

  #operandText(column: Column, operator: Operator, operand: Operand) {
    const count = operandCount(operator)
    if (count === 0) return ''
    const texts = (Array.isArray(operand) ? operand as readonly CellValue[] : [operand as CellValue]).map(value => this.display(column, value))
    return count === 2 ? this.t('betweenValues', { from: texts[0], to: texts[1] })
      : new Intl.ListFormat(this.language.locale, { type: 'disjunction' }).format(texts)
  }

  removeRule(id: string) {
    const without = (group: Group): Group => ({
      ...group, items: group.items.filter(item => item.id !== id).map(item => item.type === 'group' ? without(item) : item),
    })
    this.model.filterBy(without(this.model.filter))
  }

  clearCriteria = () => {
    this.model.filterBy({ ...this.model.filter, items: [] })
    this.model.search('')
  }

  /** Open one panel and close any other. A panel that a hidden button opens restores the toolbar first. */
  show(panel: Panel | undefined, filterColumn?: string) {
    if (panel && panel !== 'settings') this.minimized = false
    this.filterColumn = filterColumn
    this.panel = panel
  }

  dispose() {
    clearTimeout(this.#noticeTimer)
  }
}

/** Start a table for this session. Call `dispose` when its owner goes away. */
export function createDataTable(options: TableOptions) {
  let table!: DataTableController
  const stop = $effect.root(() => {
    table = new DataTableController(options)
  })
  return {
    table,
    dispose() {
      table.dispose()
      stop()
    },
  }
}
