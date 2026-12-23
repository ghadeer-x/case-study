/**
 * Keyboard, focus, ranges, editing, column order and column width for one interactive grid.
 *
 * Grid positions count the header row and the checkbox column: row 0 is the header and column 0 holds the checkboxes.
 * The column after the last one holds only the "Add column" button in the header. UI SDK moves by position. A position
 * is never an identity, so this primitive remembers the row ID and column ID of the active cell. It finds that cell
 * again when a sort, a filter or a new column moves it, and it drops a range whose members could have changed.
 *
 * `createGridFocus`, `createCellRange`, `createInlineEdit` and `createResize` are experimental in UI SDK. Keep them
 * inside this file, so an upgrade breaks in one place.
 * @module
 */
import {
  byCell, byCellRange, cellsToText, createCellRange, createGridFocus, createInlineEdit, createReorder, createResize,
  createSelection, definePrimitive, isRTL, selects, textToCells,
  type CellBounds, type CellRange, type GridCell, type ReorderDraft, type ReorderMessage, type ResizeDraft,
} from '../../../vendor/ui_sdk/index'

export type CellId = Readonly<{ rowId: string; columnId: string }>
/** `text` opens an editor, `toggle` changes at once, and `none` is read only. */
export type EditMode = 'text' | 'toggle' | 'none'

/** What the grid asks of its table. The table decides every value. */
export interface GridActions {
  readonly addsColumns: boolean
  readonly locked: boolean
  mode(cell: CellId): EditMode
  /** The unformatted value that an editor starts with. */ text(cell: CellId): string
  /** Keep the text and return true, or explain the problem and return false. */ commit(cell: CellId, text: string): boolean
  /** An editor closed without a change. */ canceled(): void
  toggle(cell: CellId): void
  /** A person asked for a read-only cell. */ opened(cell: CellId): void
  clear(cells: readonly CellId[]): void
  copied(cells: number): void
  paste(at: CellId, values: readonly (readonly string[])[], onto: readonly (readonly CellId[])[]): void
  sort(columnId: string, add: boolean): void
  openMenu(columnId: string): void
  addColumn(): void
  select(rowIds: readonly string[]): void
  selectPage(): void
  reorder(columnIds: readonly string[]): void
  /** A width in pixels while the edge moves, or nothing when it stops. */ resize(columnId: string, width: number): void
  /** The active row, so a new row can settle when focus leaves it. */ entered(cell: CellId | undefined): void
  left(): void
  /** Resolves after the table drew its last change. */ drawn(): Promise<void>
  /** Turn to the page that holds a row, or return false when the criteria hide it. */ reveal(rowId: string): boolean
  rangeText(bounds: CellBounds): string
  moveText(message: ReorderMessage): string
  widthText(columnId: string, width: number): string
}

/** An optional action for an existing host row. Shift+Enter leaves ordinary cell keys intact. */
export type RowAction = { label: string; run(cell: CellId): void }

export type CellToggle = (cell: CellId) => { checked: boolean; pending: boolean; run(): void } | undefined

export interface GridOptions {
  cellToggle?: CellToggle
  rowAction?: RowAction
  /** Row IDs in the order they show, with a new row last. */ rows: readonly string[]
  /** IDs of the visible columns, with the pinned ones at their side. */ columns: readonly string[]
  /** Columns that a drag can reorder. */ movable: readonly string[]
  widths: Readonly<Record<string, number>>
  selected: readonly string[]
  actions: GridActions
}

export interface GridState {
  active: GridCell | null
  range: CellRange | null
  /** The `cellKey` of the open editor. */ editing: string | null
  movable: string[]
  columnDraft: ReorderDraft | null
  widthDraft: ResizeDraft | null
  selected: string[]
}

export const cellKey = (rowId: string, columnId: string) => rowId + ':' + columnId
const cellOf = (key: string): CellId => {
  const at = key.indexOf(':')
  return { rowId: key.slice(0, at), columnId: key.slice(at + 1) }
}
const ROWS_PER_JUMP = 10

export const dataTable = definePrimitive({
  name: 'data-table',
  options: { rows: 'value', columns: 'value', movable: 'value', widths: 'value', selected: 'value', actions: 'value', rowAction: 'value', cellToggle: 'value' },
  state: (options: GridOptions): GridState => ({
    active: null, range: null, editing: null, movable: [...options.movable], columnDraft: null, widthDraft: null,
    selected: [...options.selected],
  }),
  sync: options => ({ movable: [...options.movable], selected: [...options.selected] }),
  live: ['widthDraft', 'columnDraft'],

  api: context => {
    const { store } = context, options = () => context.options(), actions = () => options().actions
    const lastRow = () => options().rows.length, lastColumn = () => options().columns.length
    /** The active cell by identity. A header has no row and a checkbox has no column. */
    let remembered: Partial<CellId> | undefined
    /** Whether focus was last inside this grid. Moving an element in the page drops its focus without an event. */
    let inside = false
    let shown = { rows: options().rows, columns: options().columns }

    const grid = createGridFocus<GridState>(context, {
      key: 'active',
      rows: () => lastRow() + 1,
      cols: () => lastColumn() + 2,
      pageSize: () => ROWS_PER_JUMP,
      disabled: cell => cell.col === lastColumn() + 1 && (cell.row > 0 || !actions().addsColumns),
      onMove: cell => remember(cell),
    })
    const range = createCellRange<GridState>(context, {
      key: 'range',
      grid,
      rows: () => lastRow() + 1,
      cols: () => lastColumn() + 1,
      // The header and the checkboxes hold no values, so a range never includes them.
      set(next) {
        const within = next && lastRow() && lastColumn() ? { anchor: inBody(next.anchor), end: inBody(next.end) } : null
        store.set({ range: within && same(within.anchor, within.end) ? null : within })
        return true
      },
      message: bounds => actions().rangeText({ ...bounds, top: Math.max(1, bounds.top), left: Math.max(1, bounds.left) }),
    })
    const edit = createInlineEdit<GridState>(context, {
      key: 'editing',
      value: key => actions().text(cellOf(key)),
      commit: (key, text) => actions().commit(cellOf(key), text),
      disabled: key => actions().mode(cellOf(key)) !== 'text',
    })
    const selection = createSelection(context, {
      key: 'selected',
      multiple: () => true,
      order: () => options().rows,
      set(keys) {
        actions().select(keys)
        return true
      },
    })
    const reorder = createReorder<GridState>(context, {
      slot: 'header', key: 'movable', draft: 'columnDraft', preview: true,
      orientation: () => 'horizontal',
      disabled: () => actions().locked,
      message: message => actions().moveText(message),
      set(keys) {
        actions().reorder(keys)
        return true
      },
    })
    const resize = createResize<GridState>(context, {
      boxes: () => Object.fromEntries(options().columns.map(id => [id, { x: 0, y: 0, width: options().widths[id], height: 1 }])),
      draft: 'widthDraft',
      min: () => ({ width: 80, height: 1 }),
      max: () => ({ width: 640, height: 1 }),
      step: () => 8,
      largeStep: () => 40,
      disabled: () => actions().locked,
      message: ({ key, box }) => actions().widthText(key, Math.round(box.width)),
      set(boxes, details) {
        const changed = Object.keys(boxes).find(id => boxes[id].width !== options().widths[id])
        if (changed) actions().resize(changed, boxes[changed].width)
        return details.reason !== undefined
      },
    })

    function same(a: GridCell, b: GridCell) {
      return a.row === b.row && a.col === b.col
    }
    function inBody(cell: GridCell): GridCell {
      return { row: Math.min(lastRow(), Math.max(1, cell.row)), col: Math.min(lastColumn(), Math.max(1, cell.col)) }
    }
    function idOf(cell: GridCell): Partial<CellId> {
      return { rowId: options().rows[cell.row - 1], columnId: options().columns[cell.col - 1] }
    }
    function dataCell(cell: GridCell): CellId | undefined {
      const { rowId, columnId } = idOf(cell)
      return rowId !== undefined && columnId !== undefined ? { rowId, columnId } : undefined
    }
    function remember(cell: GridCell) {
      remembered = idOf(cell)
      actions().entered(dataCell(cell))
    }

    /** Put the active cell back on the row and column it was on. The nearest cell replaces one that is gone. */
    function relocate(next: GridOptions) {
      if (next.rows === shown.rows && next.columns === shown.columns) return
      const before = shown, active = store.get().active
      shown = { rows: next.rows, columns: next.columns }
      const sameColumns = before.columns.length === next.columns.length && before.columns.every((id, at) => id === next.columns[at])
      const sameRows = before.rows.length === next.rows.length && before.rows.every((id, at) => id === next.rows[at])
      if (sameColumns && sameRows) return
      if (store.get().range) store.set({ range: null })
      if (!active) return
      const { rowId, columnId } = remembered ?? {}
      const row = active.row === 0 ? 0 : rowId !== undefined ? next.rows.indexOf(rowId) + 1 : -1
      const col = active.col === 0 ? 0 : columnId !== undefined ? next.columns.indexOf(columnId) + 1 : -1
      const found = {
        row: active.row === 0 ? 0 : row > 0 ? row : Math.min(active.row, next.rows.length),
        col: active.col === 0 ? 0 : col > 0 ? col : Math.min(active.col, next.columns.length),
      }
      if (!same(found, active)) store.set({ active: found })
      remembered = { rowId: next.rows[found.row - 1], columnId: next.columns[found.col - 1] }
      // The old row is still on screen here. Focus is lost only after the table draws the new ones.
      if (inside && !store.get().editing) {
        void next.actions.drawn().then(() => {
          if (document.activeElement === document.body) grid.focus(store.get().active ?? found)
        })
      }
    }
    context.onOptions(next => relocate(next))

    /** Close the open editor first. It keeps focus when its text is not valid. */
    function settle() {
      return !store.get().editing || edit.end('imperative')
    }
    function open(cell: CellId, details: { reason: 'edit-key' | 'double-click' | 'type' | 'imperative'; event?: Event; text?: string }) {
      if (actions().mode(cell) === 'none') {
        actions().opened(cell)
        return false
      }
      if (actions().mode(cell) === 'toggle') {
        if (details.text === undefined) actions().toggle(cell)
        return details.text === undefined
      }
      return settle() && edit.start(cellKey(cell.rowId, cell.columnId), details)
    }
    function positionOf({ rowId, columnId }: CellId): GridCell | undefined {
      const row = options().rows.indexOf(rowId) + 1, col = options().columns.indexOf(columnId) + 1
      return row && col ? { row, col } : undefined
    }
    /** Focus a cell by identity once the table has drawn it. The table turns to its page first when that is another one. */
    async function goTo(cell: CellId, editing = false) {
      await actions().drawn()
      if (!positionOf(cell) && actions().reveal(cell.rowId)) await actions().drawn()
      const at = positionOf(cell)
      if (!at) return false
      grid.focus(at)
      if (editing && actions().mode(cell) === 'text') open(cell, { reason: 'imperative' })
      return true
    }
    /** A new value can move its row under the current sort. Focus stays with that row. */
    function toggle(cell: CellId) {
      actions().toggle(cell)
      void goTo(cell)
    }
    /** The next cell in reading order that can change, starting after one cell. */
    function following(key: string, forward: boolean): CellId | undefined {
      const { rows, columns } = options(), from = positionOf(cellOf(key))
      if (!from) return
      const step = forward ? 1 : -1
      for (let at = (from.row - 1) * columns.length + from.col - 1 + step; at >= 0 && at < rows.length * columns.length; at += step) {
        const cell = { rowId: rows[Math.floor(at / columns.length)], columnId: columns[at % columns.length] }
        if (actions().mode(cell) !== 'none') return cell
      }
    }

    function cellsIn(bounds: CellBounds): CellId[][] {
      const { rows, columns } = options()
      return rows.slice(bounds.top - 1, bounds.bottom)
        .map(rowId => columns.slice(bounds.left - 1, bounds.right).map(columnId => ({ rowId, columnId })))
    }
    /** The range, or the active cell alone. */
    const inCell = () => !!document.activeElement && !!grid.placeOf(document.activeElement)
    function chosen(): CellId[][] {
      const bounds = range.bounds(store.get())
      return bounds && bounds.top > 0 && bounds.left > 0 && bounds.right <= lastColumn() ? cellsIn(bounds) : []
    }

    function headerKey(event: KeyboardEvent, columnId: string | undefined) {
      const menu = event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey || event.key === 'ArrowDown' && event.altKey
      if (columnId === undefined) {
        if (event.key !== 'Enter' && event.key !== ' ') return false
        actions().addColumn()
      } else if (menu) actions().openMenu(columnId)
      else if (event.key === 'Enter' || event.key === ' ') actions().sort(columnId, event.shiftKey)
      else return false
      event.preventDefault()
      return true
    }
    function checkboxKey(event: KeyboardEvent, rowId: string | undefined) {
      if (event.key !== ' ' && event.key !== 'Enter') return false
      event.preventDefault()
      if (rowId === undefined) actions().selectPage()
      else if (event.shiftKey) selection.extend(rowId, { reason: 'item-press', event })
      else selection.toggle(rowId, { reason: 'item-press', event })
      return true
    }

    return {
      grid, range, edit, selection, reorder, resize, open, goTo, settle, chosen,
      /** Follow focus, so a moved or removed cell can hand it on. */
      watch(element: HTMLElement) {
        const { ownerDocument } = element
        const follow = (event: FocusEvent) => {
          const now = event.target instanceof Node && element.contains(event.target)
          if (inside && !now) actions().left()
          inside = now
        }
        ownerDocument.addEventListener('focusin', follow)
        return () => ownerDocument.removeEventListener('focusin', follow)
      },
      keydown(event: KeyboardEvent) {
        const at = event.target instanceof HTMLElement ? grid.placeOf(event.target) : undefined
        // Keys inside an editor, a checkbox or a popup belong to that control.
        if (!at || event.defaultPrevented || event.isComposing) return
        const mod = event.ctrlKey || event.metaKey, cell = dataCell(at)
        if (!cell) {
          const handled = at.row === 0 && at.col > 0 ? headerKey(event, options().columns[at.col - 1])
            : at.col === 0 && checkboxKey(event, options().rows[at.row - 1])
          if (handled) return
          if (mod && event.key.toLowerCase() === 'a') range.keydown(event)
          else if (grid.keydown(event) || event.key === 'Escape') range.select(null)
          return
        }
        const action = options().rowAction
        if (action && event.key === 'Enter' && event.shiftKey && !mod && !event.altKey) {
          event.preventDefault()
          if (!event.repeat) action.run(cell)
          return
        }
        if ((event.key === ' ' || event.key === 'Enter') && !mod && !event.shiftKey && !event.altKey) {
          const control = options().cellToggle?.(cell)
          if (control) {
            event.preventDefault()
            if (!control.pending && !event.repeat) control.run()
            return
          }
        }
        if (event.key === ' ' && !mod && !event.shiftKey) {
          event.preventDefault()
          if (actions().mode(cell) === 'toggle') toggle(cell)
          return
        }
        if ((event.key === 'Delete' || event.key === 'Backspace') && !mod && !event.altKey) {
          event.preventDefault()
          actions().clear(chosen().flat())
          return
        }
        if (actions().mode(cell) === 'toggle' && event.key === 'Enter') {
          event.preventDefault()
          toggle(cell)
          return
        }
        if (actions().mode(cell) === 'none' && event.key === 'Enter' && !mod && !event.shiftKey) {
          event.preventDefault()
          actions().opened(cell)
          return
        }
        if (actions().mode(cell) === 'text' && edit.keydown(event, cellKey(cell.rowId, cell.columnId))) return
        range.keydown(event)
      },
      copy(event: ClipboardEvent) {
        // The browser names the text under the caret as the target, so the focused cell decides.
        if (!inCell()) return
        const cells = chosen()
        if (!cells.length) return
        event.preventDefault()
        event.clipboardData?.setData('text/plain', cellsToText(cells.map(row => row.map(cell => actions().text(cell)))))
        actions().copied(cells.length * cells[0].length)
      },
      paste(event: ClipboardEvent) {
        if (!inCell()) return
        const cells = chosen(), text = event.clipboardData?.getData('text/plain')
        if (!cells.length || !text) return
        event.preventDefault()
        actions().paste(cells[0][0], textToCells(text), cells)
      },
      /** A press on a control inside a cell belongs to that control. */
      press(event: PointerEvent, cell: GridCell) {
        // An icon inside a button is an SVG element, so any element counts.
        const target = event.target instanceof Element ? event.target : undefined
        if (target?.closest('[data-cell-editor]')) return
        if (cell.row === 0 || cell.col === 0) {
          if (event.button !== 0 || target?.closest('[data-resize-handle]')) return
          grid.focus(cell, { reason: 'item-press', event })
          range.select(null)
        } else if (target?.closest('button')) grid.focus(cell, { reason: 'item-press', event })
        else range.pointerdown(event, cell)
      },
      inputKeydown(event: KeyboardEvent) {
        const key = store.get().editing
        if (!key || event.isComposing) return
        const { target } = event
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault()
          if (edit.end('enter-key', event)) void goTo(cellOf(key))
        } else if (event.key === 'Enter' && target instanceof HTMLTextAreaElement && target.value.includes('\n')) return
        else if (event.key === 'Escape') {
          edit.inputKeydown(event)
          actions().canceled()
        } else if (event.key === 'Tab') {
          const next = following(key, !event.shiftKey)
          if (edit.inputKeydown(event)) void goTo(next ?? cellOf(key), !!next)
        } else {
          edit.inputKeydown(event)
          if (event.key === 'Enter' && !store.get().editing) void goTo(cellOf(key))
        }
      },
      /** Focus moved off the editor. Its own calendar or list still counts as the editor. */
      inputLeft(event: FocusEvent) {
        const editor = event.currentTarget instanceof HTMLElement ? event.currentTarget.closest('[data-cell-editor]') : null
        if (event.relatedTarget instanceof Node && editor?.contains(event.relatedTarget)) return
        if (editor?.querySelector('[data-cell-popup], [data-calendar-popup]')) return
        edit.end('focus-out', event)
      },
      /** Close without saving text. A list or a calendar has then stored its own value. */
      cancelEdit() {
        const key = store.get().editing
        edit.cancel()
        actions().canceled()
        if (key) void goTo(cellOf(key))
      },
      /** The physical edge that a column grows from. */
      edge: (element: HTMLElement): 'e' | 'w' => isRTL(element) ? 'w' : 'e',
    }
  },

  slots: slot => ({
    root: slot<object, Pick<GridState, 'widthDraft' | 'columnDraft' | 'range' | 'editing'>>({
      role: 'grid',
      keys: { none: 'Focus stays on a cell. The grid listens here for all of them.' },
      state: ({ widthDraft, columnDraft, range, editing }) => ({ widthDraft, columnDraft, range, editing }),
      on: {
        keydown: (event, { api }) => api.keydown(event),
        copy: (event, { api }) => api.copy(event),
        paste: (event, { api }) => api.paste(event),
      },
      bind: (element, { api }) => api.watch(element),
    }),
    // The key travels as `value`. As `id` it would reach the page, where two tables or a header and its handle repeat it.
    header: slot<{ value: string; row: number; col: number; draggable?: boolean }, { active: boolean }>({
      props: { value: 'string', row: 'number', col: 'number', draggable: 'boolean' },
      role: 'columnheader',
      selects: selects({ active: byCell, range: [], editing: [], movable: [], columnDraft: [], widthDraft: [], selected: [] }),
      attrs: (state, { props, api }) => ({
        tabindex: api.grid.tabIndex(state, props),
        'data-active': api.grid.isActive(state, props) ? '' : undefined,
      }),
      state: (state, { props, api }) => ({ active: api.grid.isActive(state, props) }),
      on: { pointerdown: (event, { api, props }) => api.press(event, props) },
      bind(element, { api, props, key }) {
        const leave = api.grid.bind(element, props)
        const unlist = props.draggable ? api.reorder.bind(element, { key, props }) : undefined
        return () => {
          unlist?.()
          leave()
        }
      },
    }),
    resize: slot<{ value: string }>({
      props: { value: 'string' },
      role: 'separator',
      focus: { none: 'The column menu focuses it. The header keeps the only tab stop.' },
      keys: ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', 'Escape'],
      // The grid writes `aria-valuenow`, because the table owns the width.
      attrs: () => ({
        tabindex: '-1',
        'aria-orientation': 'vertical',
        'data-resize-handle': '',
      }),
      on: {
        pointerdown(event, { el, key, api }) {
          event.stopPropagation()
          if (el) api.resize.pointerdown(event, key, api.edge(el), el)
        },
        keydown(event, { el, key, api }) {
          event.stopPropagation()
          if (event.key === 'Enter' || event.key === 'Escape') {
            event.preventDefault()
            el?.closest<HTMLElement>('[role=columnheader]')?.focus()
          } else if (el) api.resize.keydown(event, key, api.edge(el))
        },
      },
    }),
    cell: slot<{ value: string; row: number; col: number }, { active: boolean; editing: boolean }>({
      props: { value: 'string', row: 'number', col: 'number' },
      role: 'gridcell',
      focus: 'roving',
      selects: selects({
        active: byCell, range: byCellRange, editing: ({ key }) => [key],
        movable: [], columnDraft: [], widthDraft: [], selected: [],
      }),
      attrs: (state, { props, api }) => ({
        tabindex: api.grid.tabIndex(state, props),
        'data-active': api.grid.isActive(state, props) ? '' : undefined,
        ...(props.col ? api.range.cellAttrs(state, props) : undefined),
      }),
      state: (state, { key, props, api }) => ({ active: api.grid.isActive(state, props), editing: state.editing === key }),
      on: {
        pointerdown: (event, { api, props }) => api.press(event, props),
        dblclick(event, { api, key, props }) {
          if (props.col && !(event.target instanceof Element && event.target.closest('[data-cell-editor],button'))) {
            api.open(cellOf(key), { reason: 'double-click', event })
          }
        },
      },
      bind: (element, { api, props }) => api.range.bind(element, props),
    }),
    /** The text field of an open editor. */
    input: slot({
      on: {
        keydown: (event, { api }) => api.inputKeydown(event),
        focusout: (event, { api }) => api.inputLeft(event),
      },
      bind: (element, { api }) => api.edit.bindInput(element as HTMLInputElement | HTMLTextAreaElement),
    }),
  }),
})
export type DataTablePrimitive = typeof dataTable
