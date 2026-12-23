<!-- @component The selection with its actions, the latest notice, and the pages. -->
<script lang="ts">
  import { Select } from '../../select/index.js'
  import { pageSizes } from '../base/table_model.svelte'
  import type { DataTableController } from '../data_table.controller.svelte'
  import { QuaternaryButton } from '../../button/index.js'
  import { ChevronEndIcon } from '../../icon/index.js'

  let { table, inline }: {
    /** The table to describe. */ table: DataTableController
    /** Keep short Page tables free of unused pagination controls. */ inline: boolean
  } = $props()
  const { t, model } = $derived(table)
  const count = $derived(model.selected.size)
  const paginate = $derived(!inline || (table.dataset?.rows.length ?? 0) > pageSizes[0])
  const from = $derived(model.results.length ? model.page * model.pageSize + 1 : 0)

  /** The button disappears with the selection, so focus returns to the grid. */
  function act(action: () => void) {
    action()
    table.focusGrid()
  }
</script>

<footer class={['flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs',
  (paginate || count || table.notice) && 'min-h-11 py-1', !inline && 'border-t border-page-line px-3']} data-region="data-table-footer">
  {#if count}
    <div role="group" aria-label={t('selectedCount', { count: table.count(count) })} class="flex min-w-0 flex-wrap items-center gap-1">
      <span class="pe-1 font-medium">{t('selectedCount', { count: table.count(count) })}</span>
      {#if model.selectedElsewhere}<span class="pe-1 text-muted-foreground">{t('selectedHidden', { count: table.count(model.selectedElsewhere) })}</span>{/if}
      {#if model.results.length > count - model.selectedElsewhere}
        <QuaternaryButton size="sm" label={t('selectResults', { count: table.count(model.results.length) })} onclick={() => model.selectResults()}/>
      {/if}
      <QuaternaryButton size="sm" label={t('copy')} onclick={table.copyRows}/>
      {#if !table.readOnly}
      <QuaternaryButton size="sm" label={t('duplicateRows')} onclick={table.duplicateRows}/>
      <QuaternaryButton size="sm" intent="destructive" label={t('deleteRows')} onclick={() => { table.dialog = { type: 'remove_rows', rowIds: [...model.selected] } }}/>
      {/if}
      <QuaternaryButton size="sm" label={t('clearSelection')} onclick={() => act(() => model.clearSelection())}/>
    </div>
  {/if}
  <p role="status" class="min-w-0 flex-1 text-muted-foreground" data-region="notice">{table.notice}</p>
  {#if paginate}
  <nav aria-label={t('pagination')} class="flex items-center gap-2">
    <div class="flex items-center gap-2 text-muted-foreground @max-[40rem]/table:[&>[data-slot=select-label]]:sr-only">
      <Select class="h-8 py-0 text-xs" label={t('rowsPerPage')} value={String(model.pageSize)}
        onValueChange={value => model.showPerPage(Number(value))}
        items={pageSizes.map(size => ({ value: String(size), label: table.count(size) }))}/>
    </div>
    <span class="tabular-nums">{t('pageBounds', {
      from: table.count(from), to: table.count(from + model.pageRows.length - Number(from > 0)), total: table.count(model.results.length),
    })}</span>
    <span class="flex">
      <QuaternaryButton size="sm" icon={ChevronEndIcon} label={t('previousPage')} class="ltr:[&_svg]:-scale-x-100" state={model.page ? 'active' : 'disabled'} onclick={() => model.goTo(model.page - 1)}/>
      <QuaternaryButton size="sm" icon={ChevronEndIcon} label={t('nextPage')} class="rtl:[&_svg]:-scale-x-100" state={model.page < model.pageCount - 1 ? 'active' : 'disabled'} onclick={() => model.goTo(model.page + 1)}/>
    </span>
  </nav>
  {/if}
</footer>
