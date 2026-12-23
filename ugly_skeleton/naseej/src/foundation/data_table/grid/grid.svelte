<!--
@component
The rows and columns, with one tab stop for all of them. The primitive owns focus, ranges, editing, order and widths.
This file draws the cells and joins the primitive to the table.
-->
<script lang="ts">
  import { CheckField } from '../../checkbox/index.js'
  import { onMount, setContext, untrack } from 'svelte'
  import { GridCell, GridHeader, GridResize } from '../base/data_table.parts'
  import { cellKey, dataTable, type CellToggle, type RowAction } from '../base/data_table.primitive'
  import { cellClass, footClass, headClass, tableClass } from '../base/data_table.styles'
  import { MAXIMUM_WIDTH, MINIMUM_WIDTH, SELECT_WIDTH } from '../base/table_model.svelte'
  import type { DataTableController } from '../data_table.controller.svelte'
  import CellEditor from '../editors/cell_editor.svelte'
  import { totalText } from '../footer/total_text'
  import CellValue from './cell_value.svelte'
  import KindIcon from './kind_icon.svelte'
  import { ContentButton, QuaternaryButton } from '../../button/index.js'
  import { ArrowDownIcon, ArrowUpIcon, CrossIcon, FileTextIcon, MoreHorizontalIcon, PlusIcon } from '../../icon/index.js'
  import { TableBody, TableFooter, TableHeader, TableRow } from '../../../vendor/shadcn/components/ui/table/index.js'
  import { usePart, usePrimitive } from '../../../vendor/ui_sdk/index'

  let { table, id, inline, rowAction, cellToggle }: {
    /** The host supplies checked and pending state for an authorized cell. */ cellToggle?: CellToggle
    /** Host action with the same shortcut in every value cell. */ rowAction?: RowAction
    /** The table to show and change. */ table: DataTableController
    /** Prefix of element IDs that the menus point at. */ id: string
    /** Give short tables their natural height inside a Page. */ inline: boolean
  } = $props()
  const { model } = untrack(() => table)
  const { t } = $derived(table)
  const instanceId = $props.id()
  /** Beside host rows, the toolbar's Add column also shows hidden columns. This button only makes a new one. */
  const addLabel = $derived(t(table.readOnly ? 'newColumn' : 'addColumn'))

  const rows = $derived(table.draft ? [...model.pageRows, table.draft] : model.pageRows)
  const rowIds = $derived(rows.map(row => row.id))
  const columnIds = $derived(model.columns.map(column => column.id))
  const movable = $derived(columnIds.filter(column => !model.pinOf(column)))
  const widths = $derived(Object.fromEntries(columnIds.map(column => [column, model.widthOf(column)])))
  const selected = $derived([...model.selected])

  const toggleFor: CellToggle = cell => table.isSystem(cell.columnId) ? undefined : cellToggle?.(cell)
  const handle = usePrimitive(dataTable, () => ({ id: instanceId, rows: rowIds, columns: columnIds, movable, widths, selected, rowAction, cellToggle: toggleFor, actions: table }))
  setContext(dataTable, handle)
  const root = usePart(handle, 'root')

  let scroller = $state<HTMLElement>()
  let available = $state(0)
  const widthOf = (column: string) => root.state.widthDraft?.key === column ? Math.round(root.state.widthDraft.box.width) : widths[column]
  const leadingWidth = $derived(rowAction ? SELECT_WIDTH * 2 : SELECT_WIDTH)
  /** The last column holds the Add button and takes the room that is left. */
  const total = $derived(columnIds.reduce((sum, column) => sum + widthOf(column), leadingWidth + (table.addsColumns ? 140 : 0)))
  /** Pinned columns would cover most of a narrow table, so they scroll with the rest there. */
  const sticks = $derived.by(() => {
    const pinned = columnIds.filter(column => model.pinOf(column)).reduce((sum, column) => sum + widthOf(column), leadingWidth)
    return !available || pinned <= available * 0.6
  })
  const offsets = $derived.by(() => {
    const result = new Map<string, string>()
    let start = leadingWidth, end = 0
    for (const column of columnIds) {
      if (model.pinOf(column) !== 'start') continue
      result.set(column, `inset-inline-start:${start}px`)
      start += widthOf(column)
    }
    for (const column of [...columnIds].reverse()) {
      if (model.pinOf(column) !== 'end') continue
      result.set(column, `inset-inline-end:${end}px`)
      end += widthOf(column)
    }
    return sticks ? result : new Map<string, string>()
  })
  /** Sticky cells cover the edges, so a focused cell scrolls clear of them. */
  const clearance = $derived.by(() => {
    const held = (side: 'start' | 'end') => sticks ? columnIds.filter(column => model.pinOf(column) === side).reduce((sum, column) => sum + widthOf(column), 0) : 0
    return `scroll-padding-block:${model.density === 'compact' ? 34 : 46}px 38px;scroll-padding-inline:${leadingWidth + held('start')}px ${held('end')}px`
  })
  /** Where a dragged column would land. The columns themselves stay still until the drop. */
  const drop = $derived.by(() => {
    const draft = root.state.columnDraft
    if (!draft || draft.order.every((column, position) => column === movable[position])) return
    const at = draft.order.indexOf(draft.key), next = draft.order[at + 1]
    return next ? { column: next, side: 'start' } : { column: draft.order[at - 1], side: 'end' }
  })
  const first = $derived(model.page * model.pageSize)
  const head = (column: string) => `${id}-head-${column}`
  const plain = 'cursor-pointer rounded-md outline-none hover:bg-page-ink/5 [&>svg]:size-4'

  onMount(() => table.connect({
    editing: () => root.state.editing !== null,
    goTo: handle.api.goTo,
    settle: handle.api.settle,
    cancelEdit: () => handle.api.edit.cancel(),
    focus: () => scroller?.querySelector<HTMLElement>('table [tabindex="0"]')?.focus(),
    focusHeader: column => {
      const col = columnIds.indexOf(column) + 1
      if (col) handle.api.grid.focus({ row: 0, col })
    },
    focusEdge: column => document.getElementById(head(column))?.closest('th')?.querySelector<HTMLElement>('[data-resize-handle]')?.focus(),
    measure: column => {
      const contents = scroller?.querySelectorAll<HTMLElement>(`[data-column="${CSS.escape(column)}"] [data-content]`) ?? []
      // A cut-off value reports its whole width. The extra room holds the column's two buttons.
      return Math.max(...[...contents].map(content => content.scrollWidth + (content.closest('th') ? 84 : 4)), MINIMUM_WIDTH)
    },
  }))

  function moveColumn(event: PointerEvent, column: string) {
    if (!table.locked && !model.pinOf(column)) handle.api.reorder.pointerdown(event, column)
  }
</script>

<div bind:this={scroller} bind:clientWidth={available} style={clearance}
  class={['w-full overflow-auto overscroll-x-contain bg-page [scrollbar-width:thin] print:overflow-visible',
    inline ? 'max-h-[clamp(18rem,52dvh,34rem)] print:max-h-none' : 'h-full overscroll-y-contain']} data-region="data-table-scroll">
  <table {...root.slot({
    class: ['group/grid', tableClass], style: `min-width:${total}px`,
    'data-density': model.density, 'data-dividers': model.dividers ? '' : undefined,
    'aria-label': table.dataset?.name, 'aria-rowcount': model.results.length + 1, 'aria-colcount': columnIds.length + 1,
  })}>
    <colgroup>
      <col style:width="{leadingWidth}px"/>
      {#each columnIds as column (column)}<col style:width="{widthOf(column)}px"/>{/each}
      <col/>
    </colgroup>
    <TableHeader>
      <TableRow class="border-0 hover:bg-transparent">
        <GridHeader value="select" row={0} col={0} aria-label={t('selectPage')} class={[headClass(true), 'start-0']}>
          <span class="grid w-11 place-items-center">
            <CheckField tabindex={-1} aria-label={t('selectPage')} checked={model.pageSelection} disabled={!model.pageRows.length}
              onCheckedChange={() => model.togglePage()} onmousedown={event => event.preventDefault()}/>
          </span>
        </GridHeader>
        {#each model.columns as column, position (column.id)}
          {const sort = $derived(model.sortOf(column.id))}
          <GridHeader value={column.id} row={0} col={position + 1} draggable={!model.pinOf(column.id)} data-column={column.id}
            aria-sort={sort?.priority === 1 ? sort.descending ? 'descending' : 'ascending' : undefined}
            class={headClass(offsets.has(column.id))} style={offsets.get(column.id)}>
            <div id={head(column.id)} class={['flex h-full items-center gap-0.5 ps-2 pe-1.5', root.state.columnDraft?.key === column.id && 'opacity-40']}>
              <ContentButton tabindex={-1} title={column.label} class="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 px-1 text-start outline-none hover:text-page-ink [&>svg]:size-4 [&>svg]:shrink-0"
                onclick={event => table.sort(column.id, event.shiftKey)} onpointerdown={event => moveColumn(event, column.id)}>
                <span class="shrink-0 [&>svg]:size-[1.125rem]"><KindIcon kind={column.kind}/></span>
                <bdi data-content dir="auto" class="truncate">{column.label}</bdi>
                {#if column.required}<span aria-hidden="true" class="text-destructive">*</span><span class="sr-only">{t('required')}</span>{/if}
                {#if sort}
                  {#if sort.descending}<ArrowDownIcon/>{:else}<ArrowUpIcon/>{/if}
                  {#if model.sorts.length > 1}<span class="text-xs text-muted-foreground" aria-label={t('sortPriority', { number: table.count(sort.priority) })}>{table.count(sort.priority)}</span>{/if}
                {/if}
              </ContentButton>
              <ContentButton tabindex={-1} class={['grid size-6 shrink-0 place-items-center hover:text-page-ink pointer-coarse:size-9 pointer-fine:opacity-0 group-hover/head:opacity-100 group-focus-within/head:opacity-100 aria-expanded:opacity-100 motion-safe:transition-opacity', plain]}
                aria-label={t('columnOptions', { column: column.label })} aria-haspopup="menu" aria-expanded={table.menuColumn === column.id}
                onclick={() => table.openMenu(column.id)}><MoreHorizontalIcon/></ContentButton>
            </div>
            {#if drop?.column === column.id}<span class={['absolute inset-y-0 w-0.5 bg-ring', drop.side === 'start' ? 'start-0' : 'end-0']}></span>{/if}
            {#if !table.locked}
              <GridResize value={column.id} aria-label={t('columnWidth', { column: column.label, width: table.count(widthOf(column.id)) })}
                aria-valuenow={widthOf(column.id)} aria-valuemin={MINIMUM_WIDTH} aria-valuemax={MAXIMUM_WIDTH} ondblclick={() => table.fitColumn(column.id)}
                class="absolute inset-y-0 -end-1 z-10 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-1 after:start-1/2 after:w-0.5 after:rounded-full hover:after:bg-ring focus:after:w-1 focus:after:bg-ring"/>
            {/if}
          </GridHeader>
        {/each}
        {#if table.addsColumns}
          <GridHeader value="add" row={0} col={columnIds.length + 1} aria-label={addLabel} class={headClass(false)}>
            <ContentButton tabindex={-1} aria-label={addLabel} title={addLabel} onclick={table.addColumn}
              class={['mx-1.5 flex h-8 max-w-full items-center gap-1.5 px-1.5 text-page-secondary hover:text-page-ink', plain]}><PlusIcon/><span class="truncate">{addLabel}</span></ContentButton>
          </GridHeader>
        {:else}<td class={headClass(false)}></td>{/if}
      </TableRow>
    </TableHeader>
    <TableBody>
      {#each rows as row, index (row.id)}
        {const isDraft = $derived(row.id === table.draft?.id)}
        <TableRow class="group/row border-0 hover:bg-page-muted" data-state={model.selected.has(row.id) ? 'selected' : undefined}
          data-draft={isDraft ? '' : undefined} aria-rowindex={first + index + 2}>
          <GridCell value={cellKey(row.id, '')} row={index + 1} col={0} class={[cellClass(true), 'start-0']}>
            <div class="flex items-center">
              <span class="grid w-11 place-items-center">
                {#if isDraft}
                  <ContentButton tabindex={-1} aria-label={t('discardRow')} title={t('discardRow')} onclick={table.discardDraft}
                    class={['grid size-6 place-items-center text-muted-foreground', plain]}><CrossIcon/></ContentButton>
                {:else}
                  <CheckField tabindex={-1} aria-label={t('selectRow', { number: table.count(first + index + 1) })} checked={model.selected.has(row.id)}
                    onmousedown={event => event.preventDefault()} class={['motion-safe:transition-opacity', !model.selected.size && 'pointer-fine:opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100']}
                    onclick={event => {
                      event.preventDefault()
                      if (event.shiftKey) handle.api.selection.extend(row.id, { reason: 'item-press', event })
                      else handle.api.selection.toggle(row.id, { reason: 'item-press', event })
                    }}/>
                {/if}
              </span>
              {#if rowAction && !isDraft && columnIds.length}
                <QuaternaryButton size="sm" icon={FileTextIcon} label={rowAction.label}
                  aria-keyshortcuts="Shift+Enter" tabindex={-1}
                  class="mx-auto text-page-secondary hover:text-page-ink pointer-coarse:size-11 print:hidden"
                  onclick={() => rowAction?.run({ rowId: row.id, columnId: columnIds[0] })}/>
              {/if}
            </div>
          </GridCell>
          {#each model.columns as column, position (column.id)}
            {const cell = $derived({ rowId: row.id, columnId: column.id })}
            {const value = $derived(row.cells[column.id] ?? null)}
            {const control = $derived(!isDraft && toggleFor(cell))}
            <GridCell value={cellKey(row.id, column.id)} row={index + 1} col={position + 1} data-column={column.id}
              class={cellClass(offsets.has(column.id))} style={offsets.get(column.id)}
              aria-keyshortcuts={rowAction && !isDraft ? 'Shift+Enter' : undefined}
              aria-invalid={isDraft && table.missing.has(column.id) ? true : undefined}>
              {#snippet children(state)}
                {#if state.editing}
                  <CellEditor {table} {column} {cell} close={handle.api.cancelEdit}/>
                {:else if control}
                  <div class="flex items-center px-3 pointer-coarse:min-h-11">
                    <CheckField tabindex={-1} aria-label={column.label} checked={control.checked}
                      aria-busy={control.pending} disabled={control.pending}
                      class={['pointer-coarse:after:-inset-3']}
                      onmousedown={event => event.preventDefault()}
                      onclick={event => {
                        event.preventDefault()
                        if (control && !control.pending) control.run()
                      }}/>
                  </div>
                {:else}
                  <CellValue {column} {value} text={table.display(column, value)} query={isDraft ? '' : model.query} wrap={model.wrap}/>
                  {#if isDraft && table.missing.has(column.id)}<span class="absolute inset-x-3 top-1/2 -translate-y-1/2 truncate text-xs text-destructive">{t('required_value')}</span>{/if}
                {/if}
              {/snippet}
            </GridCell>
          {/each}
          <td class="border-b border-page-ink/15"></td>
        </TableRow>
      {/each}
    </TableBody>
    {#if model.results.length && model.totals.some(item => item.summary !== 'none')}
      <TableFooter class="border-0 bg-transparent">
        <TableRow class="border-0 hover:bg-transparent">
          <td class={[footClass(true), 'start-0 px-0']}><span class="sr-only">{t(model.hasCriteria ? 'totalsFiltered' : 'totalsAll')}</span></td>
          {#each model.totals as item, position (item.column.id)}
            <td class={[footClass(offsets.has(item.column.id)), item.column.kind === 'number' && 'text-end']} style={offsets.get(item.column.id)} data-total={item.column.id}>
              {#if item.total}
                <span class="block truncate"><span class="font-normal text-muted-foreground">{totalText(table, item)}</span>
                  <bdi class="tabular-nums">{item.total.unit === 'value' ? table.display(item.column, item.total.value)
                    : new Intl.NumberFormat(table.language.locale, item.total.unit === 'share' ? { style: 'percent', maximumFractionDigits: 1 } : { maximumFractionDigits: 20 }).format(Number(item.total.value))}</bdi></span>
              {:else if position === 0}
                <span class="block truncate font-normal text-muted-foreground" aria-hidden="true">{t(model.hasCriteria ? 'totalsFiltered' : 'totalsAll')}</span>
              {/if}
            </td>
          {/each}
          <td class={footClass(false)}></td>
        </TableRow>
      </TableFooter>
    {/if}
  </table>
</div>
