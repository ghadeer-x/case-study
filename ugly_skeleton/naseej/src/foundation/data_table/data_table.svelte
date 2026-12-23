<!--
@component
A table that a person fills from a CSV file, edits, searches, arranges and exports. It works without a server and writes
nothing to disk. Create its controller with `createDataTable`, and keep that controller while the table is off screen.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte'
  import type { CellToggle, RowAction } from './base/data_table.primitive'
  import { isolateFromPage } from './base/fill_window'
  import ColumnDialog from './columns/column_dialog.svelte'
  import ColumnMenu from './columns/column_menu.svelte'
  import Criteria from './criteria/criteria.svelte'
  import CsvExport from './csv_export/csv_export.svelte'
  import CsvImport from './csv_import/csv_import.svelte'
  import type { DataTableController } from './data_table.controller.svelte'
  import ConfirmDialog from './dialog/confirm_dialog.svelte'
  import FilterEditor from './filter_editor/filter_editor.svelte'
  import Footer from './footer/footer.svelte'
  import Grid from './grid/grid.svelte'
  import Settings from './settings/settings.svelte'
  import SortEditor from './sort_editor/sort_editor.svelte'
  import Panel from './toolbar/panel.svelte'
  import Toolbar from './toolbar/toolbar.svelte'
  import { buttonVariants } from '../../vendor/shadcn/components/ui/button/index.js'
  import { SecondaryButton } from '../button/index.js'
  import { FileImportIcon, PlusIcon, GridTableIcon } from '../icon/index.js'
  import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '../../vendor/shadcn/components/ui/empty/index.js'
  import { FileInput, FileInputTrigger } from '../../vendor/ui_sdk/index'

  let { table, note, controls, rowAction, cellToggle, embedded = false, viewLabel }: {
    /** The session's table. */ table: DataTableController
    /** A short host text beside the row count, and below the first import prompt. */ note?: Snippet
    /** Host buttons in the toolbar. */ controls?: Snippet
    /** A host action beside each row checkbox and on Shift+Enter in a value cell. */ rowAction?: RowAction
    /** Only host values with an explicit change action expose a checkbox. */ cellToggle?: CellToggle
    /** Fit a Page section that already supplies a heading. */ embedded?: boolean
    /** Localized name of the current view. */ viewLabel?: string
  } = $props()
  const id = $props.id()
  const { t, model } = $derived(table)
  const { dialog, panel } = $derived(table)
  let root = $state<HTMLElement>()
  let width = $state(0)
  let dropping = $state(false)
  const narrow = $derived(width > 0 && width < 640)
  const inline = $derived(embedded && !table.maximized)
  const opener = $derived(`${id}-${panel === 'sort' && narrow ? 'settings' : panel}`)
  /** Focus goes back to the opener before the panel leaves the page, so it is never lost. */
  function closePanel() {
    if (document.activeElement?.closest('[data-panel]')) document.getElementById(opener)?.focus()
    table.show(undefined)
  }

  /** Undo can remove the whole table, or redo can bring it back, under the focused control. */
  const filled = $derived(!!table.dataset)
  $effect.pre(() => {
    const focus = filled ? table.focusGrid : () => document.getElementById(id + '-import')?.focus()
    if (!untrack(() => root)?.contains(document.activeElement)) return
    void tick().then(() => { if (document.activeElement === document.body) focus() })
  })

  $effect(() => {
    if (table.maximized && root) return isolateFromPage(root)
  })

  /** Focus returns to the control or the column that the dialog belongs to. */
  async function closeDialog() {
    const closed = table.dialog
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    table.dialog = undefined
    await tick()
    const columnId = closed?.type === 'column' ? closed.columnId ?? closed.beside : undefined
    if (columnId && table.column(columnId)) table.focusHeader(columnId)
    else if (closed?.type === 'import' || closed?.type === 'export' || !table.dataset) {
      (document.getElementById(id + '-settings') ?? document.getElementById(id + '-import'))?.focus()
    } else table.focusGrid()
  }

  const carriesFile = (event: DragEvent) => !table.readOnly && !table.dialog && !!event.dataTransfer?.types.includes('Files')
  function dragover(event: DragEvent) {
    if (!carriesFile(event)) return
    event.preventDefault()
    dropping = true
  }
  function drop(event: DragEvent) {
    if (!carriesFile(event)) return
    event.preventDefault()
    dropping = false
    const file = event.dataTransfer!.files[0]
    if (file) table.dialog = { type: 'import', file }
  }
  /** Escape leaves the large view only when nothing inside the table needed the key. */
  function keydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || !table.maximized) return
    if (table.dialog || table.panel || table.menuColumn || table.searching) return
    event.preventDefault()
    event.stopPropagation()
    table.maximized = false
    void tick().then(() => document.getElementById(id + '-maximize')?.focus())
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -- The region only takes keys and files that its own controls left. -->
<div bind:this={root} bind:clientWidth={width} data-naseej="data-table" data-maximized={table.maximized ? '' : undefined}
  class={['@container/table flex min-h-0 min-w-0 flex-col bg-page text-page-ink', table.maximized ? 'fixed inset-0 z-30' : inline ? 'w-full' : 'size-full',
    !inline && viewLabel && 'px-4 pt-3 sm:px-8 sm:pt-6', dropping && 'outline-2 -outline-offset-2 outline-ring outline-dashed']}
  ondragover={dragover} ondragleave={event => { if (!(event.relatedTarget instanceof Node && root?.contains(event.relatedTarget))) dropping = false }} ondrop={drop} onkeydown={keydown}>
  {#if table.dataset}
    <Toolbar {table} {id} {narrow} {note} {controls} {viewLabel} showTitle={!inline}/>
    {#if panel === 'settings'}
      <Settings {table} anchor={opener} close={closePanel} {narrow}/>
    {:else if panel}
      <div class="contents" style:--panel-width="26rem">
        {#key table.filterColumn}
          <Panel anchor={opener} title={t(panel === 'filter' ? 'filters' : 'sort')} {t} close={closePanel}>
            {#if panel === 'filter'}<FilterEditor {table} close={closePanel}/>{:else}<SortEditor {table}/>{/if}
          </Panel>
        {/key}
      </div>
    {/if}
    <Criteria {table} {id}/>
    <div class={['relative min-h-0', !inline && 'flex-1']}>
      <Grid {table} {id} {inline} rowAction={table.readOnly ? rowAction : undefined}
        cellToggle={table.readOnly ? cellToggle : undefined}/>
      {#if !model.results.length && !table.draft}
        <div class={['pointer-events-none grid place-items-center text-center', inline ? 'min-h-14 border-b border-page-line py-3' : 'absolute inset-x-0 top-11 bottom-0 p-4']}>
          <div class="pointer-events-auto grid justify-items-center gap-3" data-region="state">
            <p class="text-sm text-muted-foreground" role="status" tabindex="-1">{t(table.dataset.rows.length ? 'noMatches' : 'noRows')}</p>
            {#if table.dataset.rows.length}<SecondaryButton size="sm" label={t('clearAll')} onclick={() => { table.clearCriteria(); table.focusGrid() }}/>
            {:else if !table.readOnly}<SecondaryButton size="sm" icon={PlusIcon} showLabel label={t('addRow')} onclick={table.addRow}/>{/if}
          </div>
        </div>
      {/if}
    </div>
    <Footer {table} {inline}/>
    {#key table.menuColumn}
      {#if table.menuColumn}<ColumnMenu {table} columnId={table.menuColumn} {id}/>{/if}
    {/key}
  {:else if !table.readOnly}
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon"><GridTableIcon/></EmptyMedia>
        <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
        <EmptyDescription>{t('emptyHint')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <FileInput accept=".csv,.tsv,text/csv,text/tab-separated-values" value={[]} announcement={() => null} class="flex flex-wrap justify-center gap-2"
          onValueChange={([file]) => { if (file) table.dialog = { type: 'import', file } }} onReject={([rejected]) => { table.dialog = { type: 'import', file: rejected.file } }}>
          <FileInputTrigger id="{id}-import" class={buttonVariants()}><FileImportIcon/>{t('importCsv')}</FileInputTrigger>
          <SecondaryButton icon={PlusIcon} showLabel label={t('addColumn')} onclick={table.addColumn}/>
        </FileInput>
        {#if note}<p class="text-xs text-muted-foreground">{@render note()}</p>{/if}
      </EmptyContent>
    </Empty>
  {/if}

  {#if dialog?.type === 'import'}
    <CsvImport {table} file={dialog.file} close={closeDialog}/>
  {:else if dialog?.type === 'export'}
    <CsvExport {table} close={closeDialog}/>
  {:else if dialog?.type === 'column'}
    <ColumnDialog {table} target={dialog} close={closeDialog}/>
  {:else if dialog?.type === 'remove_column'}
    {const column = $derived(table.column(dialog.columnId))}
    <ConfirmDialog {t} title={t('deleteColumnTitle', { column: column?.label ?? '' })} close={closeDialog}
      body={t('deleteColumnBody', { count: table.count(table.filledCells(dialog.columnId)) })} confirm={() => table.removeColumn(dialog.columnId)}/>
  {:else if dialog?.type === 'remove_rows'}
    {const count = $derived(table.count(dialog.rowIds.length))}
    <ConfirmDialog {t} title={t('deleteRowsTitle')} body={t('deleteRowsBody', { count })} close={closeDialog} confirm={() => table.removeRows(dialog.rowIds)}/>
  {:else if dialog?.type === 'clear'}
    <ConfirmDialog {t} title={t('clearTableTitle')} body={t('deleteRowsBody', { count: table.count(table.dataset?.rows.length ?? 0) })} close={closeDialog} confirm={() => table.clearData()}/>
  {/if}
</div>
