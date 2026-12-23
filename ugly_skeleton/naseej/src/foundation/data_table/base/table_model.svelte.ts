/**
 * Which rows and columns show, and in what order. Nothing here changes a value.
 *
 * Search and the filter tree run once for each row before TanStack sees the data. TanStack then sorts, orders, hides,
 * pins, sizes and pages. This class owns each of those settings, so a toolbar, a header and a panel show the same one.
 * @module
 */
import type { Column, DatasetView, Row } from './dataset'
import { findRows, noFilter, orderRows, pruneFilter, rulesOf, type Group } from './criteria'
import { splice } from './lists'
import { summariesFor, summarize, type Summary } from './summaries'
import { compareValues, type Language } from './value_kinds'
import {
  columnOrderingFeature, columnPinningFeature, columnSizingFeature, columnVisibilityFeature,
  createPaginatedRowModel, createSortedRowModel, createTable, rowPaginationFeature, rowSortingFeature, tableFeatures,
  type AccessorFnColumnDef,
} from '../../../vendor/tanstack/index'

export type Sort = Readonly<{ columnId: string; descending: boolean }>
export type Side = 'start' | 'end'
export type Pins = Readonly<Record<Side, readonly string[]>>
export type Density = 'compact' | 'comfortable'
export type SystemVisibility = {
  read(): readonly string[] | undefined
  save(visibleIds: readonly string[]): void
}

export const MINIMUM_WIDTH = 80
export const MAXIMUM_WIDTH = 640
export const DEFAULT_WIDTH = 208
/** A date with its time needs more room than other values. */
const TIME_WIDTH = 220
/** The checkbox column. It is always the first column and stays at the logical start. */
export const SELECT_WIDTH = 44
export const pageSizes = [25, 50, 100, 200] as const

const features = tableFeatures({
  columnOrderingFeature, columnPinningFeature, columnSizingFeature, columnVisibilityFeature,
  rowPaginationFeature, rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})
type Definition = AccessorFnColumnDef<typeof features, Row>

export class TableModel {
  readonly #source: () => DatasetView | undefined
  readonly #language: () => Language
  /** Whether a number column starts with its sum. */ readonly #sums: boolean
  readonly #table: ReturnType<typeof createTable<typeof features, Row>>
  readonly #visibility?: SystemVisibility
  #system: readonly string[] = []

  #query = $state('')
  #filter = $state.raw<Group>(noFilter)
  #sorts = $state.raw<readonly Sort[]>([])
  /** Every column, hidden ones included. */ #order = $state.raw<readonly string[]>([])
  #hidden = $state.raw<ReadonlySet<string>>(new Set())
  #pins = $state.raw<Pins>({ start: [], end: [] })
  #widths = $state.raw<Readonly<Record<string, number>>>({})
  #summaries = $state.raw<Readonly<Record<string, Summary>>>({})
  #page = $state(0)
  #pageSize = $state(50)
  #selected = $state.raw<ReadonlySet<string>>(new Set())
  /** The selection stands for the current results, so a new filter ends it. */ #selectedResults = false
  density = $state<Density>('comfortable')
  wrap = $state(false)
  dividers = $state(true)

  /** Rows that pass the filter and the search, in input order. */
  readonly #found = $derived.by(() => {
    const dataset = this.#source()
    if (!dataset) return []
    return findRows(dataset.rows, this.#filter, this.#query, this.columns, this.#language())
  })
  readonly #definitions = $derived.by((): Definition[] => {
    const { locale } = this.#language()
    return (this.#source()?.columns ?? []).map(column => ({
      id: column.id,
      // An empty value is never compared. It stays last in both directions.
      accessorFn: row => row.cells[column.id] ?? undefined,
      sortUndefined: 'last',
      sortFn: (a, b, id) => compareValues(column, a.original.cells[id], b.original.cells[id], locale),
      minSize: MINIMUM_WIDTH, maxSize: MAXIMUM_WIDTH, size: column.kind === 'time' ? TIME_WIDTH : DEFAULT_WIDTH,
    }))
  })

  /** Every column in the order a person arranged, hidden ones included. */
  readonly arranged = $derived.by((): readonly Column[] => {
    const dataset = this.#source()
    return dataset ? this.#order.flatMap(id => dataset.column(id) ?? []) : []
  })
  /** Columns on screen, with the pinned ones at their side. */
  readonly columns = $derived.by((): readonly Column[] => {
    const dataset = this.#source()
    return dataset ? this.#visible.flatMap(id => dataset.column(id) ?? []) : []
  })
  readonly #visible = $derived.by(() => {
    const shown = this.#order.filter(id => !this.#hidden.has(id)), { start, end } = this.#pins
    const pinned = new Set([...start, ...end])
    return [...start.filter(id => shown.includes(id)), ...shown.filter(id => !pinned.has(id)), ...end.filter(id => shown.includes(id))]
  })
  /** Every result in sort order, across all pages. */
  readonly results = $derived.by((): readonly Row[] => this.#table.getSortedRowModel().rows.map(row => row.original))
  readonly pageRows = $derived.by((): readonly Row[] => this.#table.getRowModel().rows.map(row => row.original))
  readonly pageCount = $derived.by(() => Math.max(1, Math.ceil(this.#found.length / this.#pageSize)))
  readonly page = $derived.by(() => Math.min(this.#page, this.pageCount - 1))
  readonly ruleCount = $derived.by(() => rulesOf(this.#filter).length)
  readonly hasCriteria = $derived.by(() => this.ruleCount > 0 || !!this.#query.trim())
  readonly selectedRows = $derived.by(() => this.#source()?.rows.filter(row => this.#selected.has(row.id)) ?? [])
  /** Selected rows that the filter or the search hides. */
  readonly selectedElsewhere = $derived.by(() => {
    if (!this.#selected.size) return 0
    const shown = this.#found.reduce((count, row) => count + Number(this.#selected.has(row.id)), 0)
    return this.selectedRows.length - shown
  })
  readonly totals = $derived.by(() => this.columns.map(column => {
    const summary = this.summaryOf(column)
    return { column, summary, total: summarize(summary, summary === 'none' ? [] : this.#found.map(row => row.cells[column.id] ?? null)) }
  }))

  /** Create it inside an effect root. The TanStack adapter follows these options with an effect. */
  constructor(source: () => DatasetView | undefined, language: () => Language, sums = true, visibility?: SystemVisibility) {
    this.#sums = sums
    this.#visibility = visibility
    this.#source = source
    this.#language = language
    const model = this
    this.#table = createTable({
      features,
      get columns() { return model.#definitions },
      get data() { return model.#found as Row[] },
      getRowId: row => row.id,
      autoResetPageIndex: false,
      enableMultiSort: true,
      state: {
        get sorting() { return model.#sorts.map(sort => ({ id: sort.columnId, desc: sort.descending })) },
        get columnOrder() { return [...model.#order] },
        get columnVisibility() { return Object.fromEntries([...model.#hidden].map(id => [id, false])) },
        get columnPinning() { return { start: [...model.#pins.start], end: [...model.#pins.end] } },
        get columnSizing() { return { ...model.#widths } },
        get pagination() { return { pageIndex: model.page, pageSize: model.#pageSize } },
      },
    })
  }

  get query() { return this.#query }
  get filter() { return this.#filter }
  get sorts() { return this.#sorts }
  get pageSize() { return this.#pageSize }
  get selected() { return this.#selected }
  get pins() { return this.#pins }

  /** A host can recreate its grid without keeping any row values or column definitions. */
  arrangement() {
    return {
      query: this.#query, filter: this.#filter, sorts: this.#sorts,
      pageSize: this.#pageSize, selected: [...this.#selected],
      visibility: this.#order.map(id => [id, !this.#hidden.has(id)] as const),
    }
  }

  restoreArrangement(place: ReturnType<TableModel['arrangement']>) {
    const data = this.#source()
    if (!data) return
    const visibility = new Map(place.visibility)
    const hidden = data.columns.filter(({ id }) => !(visibility.get(id) ?? !this.#hidden.has(id)))
    if (hidden.length < data.columns.length) this.#hidden = new Set(hidden.map(column => column.id))
    this.search(place.query)
    this.filterBy(pruneFilter(place.filter, data.columns))
    this.sortBy(place.sorts.filter(sort => data.column(sort.columnId)))
    this.showPerPage(place.pageSize)
    this.select(place.selected.filter(id => data.row(id)))
  }

  /** Columns that start hidden and that Reset layout hides again. */
  hiddenAtStart: ReadonlySet<string> = new Set()

  /** Adopt new data without losing the arrangement. A wholly different set of columns starts over. */
  follow(next: DatasetView | undefined, place?: { columnId: string; beside: string; side: 'before' | 'after' },
    system: readonly string[] = []) {
    this.#system = system
    const columns = next?.columns ?? [], known = new Set(columns.map(column => column.id))
    let order = this.#order.filter(id => known.has(id))
    if (!order.some(id => !system.includes(id))) {
      this.#reset()
      this.#order = columns.map(column => column.id)
      this.#hidden = this.#initialVisibility()
      return
    }
    const added = system.filter(id => !order.includes(id))
    if (added.length) {
      const defaults = this.#initialVisibility()
      this.#hidden = new Set([...this.#hidden, ...added.filter(id => defaults.has(id))])
    }
    for (const [position, { id }] of columns.entries()) {
      if (order.includes(id)) continue
      const beside = place?.columnId === id ? order.indexOf(place.beside) : -1
      const at = beside >= 0 ? beside + Number(place!.side === 'after')
        : position ? order.indexOf(columns[position - 1].id) + 1 : 0
      order = splice(order, at, 0, id)
    }
    if (order.length !== this.#order.length || order.some((id, position) => id !== this.#order[position])) this.#order = order
    if (!this.#visible.length) this.#hidden = this.#initialVisibility()
    this.#filter = pruneFilter(this.#filter, columns)
    if (this.#sorts.some(sort => !known.has(sort.columnId))) this.#sorts = this.#sorts.filter(sort => known.has(sort.columnId))
    if (this.#selected.size && [...this.#selected].some(id => !next?.row(id))) {
      this.#selected = new Set([...this.#selected].filter(id => next?.row(id)))
    }
  }

  #reset() {
    this.#query = ''
    this.#filter = noFilter
    this.#sorts = []
    this.#hidden = new Set()
    this.#pins = { start: [], end: [] }
    this.#widths = {}
    this.#summaries = {}
    this.#page = 0
    this.#selected = new Set()
    this.#selectedResults = false
  }

  /** New criteria start at the first page. A selection of all results ends, because it named the old results. */
  #researched() {
    this.#page = 0
    if (this.#selectedResults) this.clearSelection()
  }

  search(query: string) {
    if (query === this.#query) return
    this.#query = query
    this.#researched()
  }

  filterBy(filter: Group) {
    this.#filter = filter
    this.#researched()
  }

  sortBy(sorts: readonly Sort[]) {
    this.#sorts = sorts
    this.#page = 0
  }

  sortOf(columnId: string) {
    const position = this.#sorts.findIndex(sort => sort.columnId === columnId)
    return position < 0 ? undefined : { priority: position + 1, descending: this.#sorts[position].descending }
  }

  /** Ascending, descending, then unsorted. `add` keeps the other sort keys and their priority. */
  cycleSort(columnId: string, add = false) {
    const current = this.sortOf(columnId), others = this.#sorts.filter(sort => sort.columnId !== columnId)
    if (!current) this.sortBy([...(add ? others : []), { columnId, descending: false }])
    else if (current.descending) this.sortBy(add ? others : [])
    else this.sortBy(add ? this.#sorts.map(sort => sort.columnId === columnId ? { columnId, descending: true } : sort) : [{ columnId, descending: true }])
  }

  /** Any rows in the current sort order, filtered ones included. */
  inOrder(rows: readonly Row[]): readonly Row[] {
    const keys = this.#sorts.flatMap(({ columnId, descending }) => {
      const column = this.#source()?.column(columnId)
      return column ? [{ column, descending }] : []
    })
    return orderRows(rows, keys, this.#language().locale)
  }

  goTo(page: number) {
    this.#page = Math.max(0, Math.min(this.pageCount - 1, page))
  }

  /** Keep the first visible row on screen when the page grows or shrinks. */
  showPerPage(size: number) {
    const first = this.page * this.#pageSize
    this.#pageSize = size
    this.#page = Math.floor(first / size)
  }

  /** Turn to the page that holds a row, or return false when the criteria hide it. */
  reveal(rowId: string) {
    const position = this.results.findIndex(row => row.id === rowId)
    if (position < 0) return false
    this.#page = Math.floor(position / this.#pageSize)
    return true
  }

  isHidden(columnId: string) {
    return this.#hidden.has(columnId)
  }

  #initialVisibility() {
    const shown = this.#system.length ? this.#visibility?.read() : undefined
    return new Set([...this.hiddenAtStart, ...this.#system.filter(id => !shown?.includes(id))])
  }

  #saveVisibility() {
    if (this.#system.length) this.#visibility?.save(this.#system.filter(id => !this.#hidden.has(id)))
  }

  /** At least one column stays visible. */
  canHide(columnId: string) {
    return !this.#hidden.has(columnId) && this.#visible.length > 1
  }

  setHidden(columnId: string, hidden: boolean) {
    if (this.isHidden(columnId) === hidden || hidden && !this.canHide(columnId)) return
    const next = new Set(this.#hidden)
    if (hidden) next.add(columnId)
    else next.delete(columnId)
    this.#hidden = next
    if (this.#system.includes(columnId)) this.#saveVisibility()
  }

  showAll() {
    this.#hidden = new Set()
    this.#saveVisibility()
  }

  pinOf(columnId: string): Side | undefined {
    return this.#pins.start.includes(columnId) ? 'start' : this.#pins.end.includes(columnId) ? 'end' : undefined
  }

  pin(columnId: string, side?: Side) {
    const start = this.#pins.start.filter(id => id !== columnId), end = this.#pins.end.filter(id => id !== columnId)
    this.#pins = {
      start: side === 'start' ? [...start, columnId] : start,
      end: side === 'end' ? [columnId, ...end] : end,
    }
  }

  /** The neighbor that a column trades places with, inside its own pinned group. */
  neighbor(columnId: string, direction: -1 | 1) {
    const side = this.pinOf(columnId), group = this.#visible.filter(id => this.pinOf(id) === side)
    const at = group.indexOf(columnId)
    return at < 0 ? undefined : group[at + direction]
  }

  move(columnId: string, direction: -1 | 1) {
    const other = this.neighbor(columnId, direction), side = this.pinOf(columnId)
    if (!other) return
    const swap = (ids: readonly string[]) => ids.map(id => id === columnId ? other : id === other ? columnId : id)
    if (side) this.#pins = { ...this.#pins, [side]: swap(this.#pins[side]) }
    else this.#order = moveBeside(this.#order, columnId, other, direction > 0)
  }

  /** A new order for the unpinned visible columns, after a drag. Hidden columns keep their place in the list. */
  arrange(columnIds: readonly string[]) {
    const moving = new Set(columnIds)
    let next = 0
    this.#order = this.#order.map(id => moving.has(id) ? columnIds[next++] : id)
  }

  moveTo(columnId: string, before: string | undefined) {
    const others = this.#order.filter(id => id !== columnId)
    this.#order = splice(others, before ? others.indexOf(before) : others.length, 0, columnId)
  }

  widthOf(columnId: string) {
    return this.#widths[columnId] ?? (this.#source()?.column(columnId)?.kind === 'time' ? TIME_WIDTH : DEFAULT_WIDTH)
  }

  resize(columnId: string, width?: number) {
    const { [columnId]: _previous, ...others } = this.#widths
    this.#widths = width === undefined ? others
      : { ...others, [columnId]: Math.round(Math.max(MINIMUM_WIDTH, Math.min(MAXIMUM_WIDTH, width))) }
  }

  /** Order, visibility, pinning, widths and wrapping return to the start. Filters, sorting and values stay. */
  resetLayout(restoreSaved = false) {
    this.#order = this.#source()?.columns.map(column => column.id) ?? []
    this.#hidden = restoreSaved ? this.#initialVisibility() : new Set([...this.hiddenAtStart, ...this.#system])
    if (!restoreSaved) this.#saveVisibility()
    this.#pins = { start: [], end: [] }
    this.#widths = {}
    this.wrap = false
  }

  summaryOf(column: Column): Summary {
    const chosen = this.#summaries[column.id]
    if (chosen && summariesFor(column.kind).includes(chosen)) return chosen
    return this.#sums && column.kind === 'number' ? 'sum' : 'none'
  }

  summarizeWith(columnId: string, summary: Summary) {
    this.#summaries = { ...this.#summaries, [columnId]: summary }
  }

  select(rowIds: Iterable<string>) {
    this.#selected = new Set(rowIds)
    this.#selectedResults = false
  }

  /** Every result on every page. It is always a separate, explicit action. */
  selectResults() {
    this.select([...this.#selected, ...this.#found.map(row => row.id)])
    this.#selectedResults = true
  }

  clearSelection() {
    this.#selected = new Set()
    this.#selectedResults = false
  }

  /** Whether all, some or none of the rows on this page are selected. */
  readonly pageSelection = $derived.by((): boolean | 'indeterminate' => {
    const count = this.pageRows.filter(row => this.#selected.has(row.id)).length
    return count === 0 ? false : count === this.pageRows.length || 'indeterminate'
  })

  togglePage() {
    const page = this.pageRows.map(row => row.id)
    if (this.pageSelection === true) {
      const leaving = new Set(page)
      this.select([...this.#selected].filter(id => !leaving.has(id)))
    } else this.select([...this.#selected, ...page])
  }
}

function moveBeside(order: readonly string[], id: string, other: string, after: boolean) {
  const others = order.filter(item => item !== id)
  return splice(others, others.indexOf(other) + Number(after), 0, id)
}
