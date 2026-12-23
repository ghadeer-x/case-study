<!-- @component Table settings. A nested panel replaces this list in place, and Back returns to the row that opened it. -->
<script lang="ts">
  import { SwitchField } from '../../switch/index.js'
  import { ContentButton } from '../../button/index.js'
  import { Select } from '../../select/index.js'
  import { tick, type Component } from 'svelte'
  import { labelClass, menuItemClass, separatorClass } from '../base/data_table.styles'
  import type { Density } from '../base/table_model.svelte'
  import type { DataTableController } from '../data_table.controller.svelte'
  import FilterEditor from '../filter_editor/filter_editor.svelte'
  import ColumnsPanel from './columns_panel.svelte'
  import SortEditor from '../sort_editor/sort_editor.svelte'
  import Panel from '../toolbar/panel.svelte'
  import {
    ArrowUpDownIcon, ChevronEndIcon, DeleteIcon, ExpandDiagonalIcon, FileExportIcon, FileImportIcon, LayoutIcon, ListFilterIcon, LockIcon, PlusIcon,
    SearchIcon, ShrinkDiagonalIcon, GridTableIcon, UndoIcon,
  } from '../../icon/index.js'

  let { table, anchor, close, narrow }: {
    /** The table to set up. */ table: DataTableController
    /** ID of the Settings button. */ anchor: string
    /** Leave the settings. */ close: () => void
    /** Offer the controls that a narrow toolbar hides. */ narrow: boolean
  } = $props()
  type Page = 'display' | 'columns' | 'filter' | 'sort'
  const { t, model } = $derived(table)
  let page = $state<Page>()
  let list = $state<HTMLElement>()
  const titles = { display: 'display', columns: 'columns', filter: 'filters', sort: 'sort' } as const
  const row = [menuItemClass, 'cursor-pointer hover:bg-accent focus-visible:bg-accent disabled:cursor-not-allowed disabled:opacity-50']

  async function back() {
    const origin = page
    page = undefined
    await tick()
    list?.querySelector<HTMLElement>(`[data-opens=${origin}]`)?.focus()
  }
  async function enter(next: Page) {
    page = next
    await tick()
    document.querySelector<HTMLElement>('[data-panel-body] :is([data-first],input:not([type=hidden]),button):not(:disabled)')?.focus()
  }
  function run(action: () => void) {
    close()
    void tick().then(action)
  }
</script>

{#snippet opens(next: Page, Icon: Component, label: string, value: string)}
  <ContentButton data-opens={next} class={row} onclick={() => enter(next)}>
    <Icon/><span class="min-w-0 flex-1 truncate">{label}</span><span class="text-xs text-muted-foreground">{value}</span><ChevronEndIcon class="rtl:-scale-x-100"/>
  </ContentButton>
{/snippet}
{#snippet action(Icon: Component, label: string, act: () => void, disabled = false, tint = '')}
  <ContentButton class={[row, tint]} {disabled} onclick={act}><Icon/><span class="min-w-0 flex-1 truncate">{label}</span></ContentButton>
{/snippet}
{#snippet toggle(label: string, checked: boolean, change: (checked: boolean) => void, Icon?: Component)}
  <label class="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-xl px-3 hover:bg-accent pointer-coarse:min-h-11 [&>svg]:size-4">
    {#if Icon}<Icon/>{/if}<span class="flex-1">{label}</span>
    <SwitchField {checked} onCheckedChange={change}/>
  </label>
{/snippet}

<div style:--panel-width={page === 'filter' || page === 'sort' ? '26rem' : undefined} class="contents">
  <Panel {anchor} {t} {close} title={page ? t(titles[page]) : t('settings')} back={page ? back : undefined}>
    {#if page === 'display'}
      <div class="grid gap-1 p-1">
        <div class={[labelClass, 'px-3 py-1']}>
          <Select data-first class="w-full" label={t('rowHeight')} value={model.density}
            onValueChange={value => { model.density = value as Density }}
            items={[{ value: 'comfortable', label: t('comfortable') }, { value: 'compact', label: t('compact') }]}/>
        </div>
        {@render toggle(t('wrapText'), model.wrap, checked => { model.wrap = checked })}
        {@render toggle(t('dividers'), model.dividers, checked => { model.dividers = checked })}
      </div>
    {:else if page === 'columns'}
      <ColumnsPanel {table}/>
    {:else if page === 'filter'}
      <FilterEditor {table} close={back}/>
    {:else if page === 'sort'}
      <SortEditor {table}/>
    {:else}
      <div bind:this={list} class="grid">
        {#if narrow || table.minimized}
          {@render action(SearchIcon, t('search'), () => run(() => { table.minimized = false; table.searching = true }))}
          {@render action(table.maximized ? ShrinkDiagonalIcon : ExpandDiagonalIcon, t(table.maximized ? 'restore' : 'maximize'), () => run(() => { table.maximized = !table.maximized }))}
          {#if !table.readOnly}{@render action(PlusIcon, t('addRow'), () => run(table.addRow))}{/if}
          <div class={separatorClass}></div>
        {/if}
        {@render opens('display', LayoutIcon, t('display'), t(model.density))}
        {@render opens('columns', GridTableIcon, t('columns'), t('countOf', { shown: table.count(model.columns.length), total: table.count(model.arranged.length) }))}
        {@render opens('filter', ListFilterIcon, t('filter'), model.ruleCount ? table.count(model.ruleCount) : t('none'))}
        {@render opens('sort', ArrowUpDownIcon, t('sort'), model.sorts.length ? table.count(model.sorts.length) : t('none'))}
        <div class={separatorClass}></div>
        {#if !table.readOnly}{@render action(FileImportIcon, t('importCsv'), () => run(() => { table.dialog = { type: 'import' } }))}{/if}
        {@render action(FileExportIcon, t('exportCsv'), () => run(() => { table.dialog = { type: 'export' } }))}
        <div class={separatorClass}></div>
        {@render toggle(t('lockLayout'), table.locked, checked => { table.locked = checked }, LockIcon)}
        {@render action(UndoIcon, t('resetLayout'), () => model.resetLayout(), table.locked)}
        {#if !table.readOnly}
        <div class={separatorClass}></div>
        {@render action(DeleteIcon, t('clearTable'), () => run(() => { table.dialog = { type: 'clear' } }), false, 'text-destructive')}
        {/if}
      </div>
    {/if}
  </Panel>
</div>
