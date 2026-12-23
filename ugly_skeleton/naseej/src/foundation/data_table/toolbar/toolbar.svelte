<!-- @component The name, the row count and the table's controls. Minimizing hides buttons and changes nothing else. -->
<script lang="ts">
  import { tick } from 'svelte'
  import { buttonVariants } from '../../../vendor/shadcn/components/ui/button/index.js'
  import { PrimaryButton, QuaternaryButton } from '../../button/index.js'
  import { menuItemClass, popoverClass } from '../base/data_table.styles'
  import type { DataTableController, Panel } from '../data_table.controller.svelte'
  import SearchField from './search_field.svelte'
  import {
    ArrowDownIcon, ArrowUpDownIcon, DoubleChevronEndIcon, DoubleChevronStartIcon, ExpandDiagonalIcon, FileImportIcon, ListFilterIcon,
    LockIcon, PlusIcon, ShrinkDiagonalIcon, SlidersIcon, GridTableIcon,
  } from '../../icon/index.js'
  import KindIcon from '../grid/kind_icon.svelte'
  import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from '../../../vendor/ui_sdk/index'
  import type { Component, Snippet } from 'svelte'

  let { table, id, narrow, note, controls, showTitle = true, viewLabel }: {
    /** The table to control. */ table: DataTableController
    /** Prefix of element IDs that the panels point at. */ id: string
    /** Move secondary controls into Settings. */ narrow: boolean
    /** Short host text beside the count. */ note?: Snippet
    /** Host buttons before Settings. */ controls?: Snippet
    /** Display the table name above the grid. */ showTitle?: boolean
    /** Name of the selected view when a host presents a database. */ viewLabel?: string
  } = $props()
  const { t, model } = $derived(table)
  const total = $derived(table.dataset?.rows.length ?? 0)
  const mirrored = 'rtl:[&_svg]:-scale-x-100'
  const createButton = 'h-8 cursor-pointer rounded-md bg-[#1967ad] text-white shadow-none hover:bg-[#155a97] pointer-coarse:min-h-11'

  async function minimize() {
    table.minimized = !table.minimized
    if (table.minimized && table.panel !== 'settings') table.show(undefined)
    await tick()
    document.getElementById(id + '-minimize')?.focus()
  }
  /** Columns a person can show again from the Add column menu. */
  const hiddenColumns = $derived(model.arranged.filter(column => model.isHidden(column.id)))
</script>

{#snippet trigger(panel: Panel, icon: Component, label: string, count = 0)}
  <span class="relative">
    <QuaternaryButton id="{id}-{panel}" size="sm" {icon} label={count ? t('applied', { label, count: table.count(count) }) : label}
      aria-expanded={table.panel === panel} aria-haspopup="dialog" class={[(table.panel === panel || count) && 'text-primary', table.panel === panel && 'bg-accent']}
      onclick={() => table.show(table.panel === panel ? undefined : panel)}/>
    {#if count}<span aria-hidden="true" class="pointer-events-none absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{table.count(count)}</span>{/if}
  </span>
{/snippet}

{#if showTitle && viewLabel && table.dataset}
  <h2 class="mb-2 truncate text-2xl font-semibold tracking-tight rtl:tracking-normal"><bdi>{table.dataset.name}</bdi></h2>
{/if}
<div data-region="data-table-toolbar" class={['flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 py-1', !viewLabel && 'px-3']}>
  <div class="flex min-w-0 flex-[1_1_auto] flex-wrap items-center gap-x-3 gap-y-1">
    {#if table.dataset}
      {#if viewLabel}
        <span class="inline-flex h-8 shrink-0 items-center gap-2 rounded-full border border-page-ink/15 bg-page-muted px-3.5 text-sm font-medium rtl:text-base [&_svg]:size-4">
          <GridTableIcon/>{viewLabel}
        </span>
      {:else if showTitle}
        <h2 class="flex min-w-0 items-center gap-2 text-base font-semibold [&_svg]:size-4 [&_svg]:shrink-0"><GridTableIcon/><bdi class="truncate">{table.dataset.name}</bdi></h2>
      {/if}
      <p class={['shrink-0 text-xs text-page-secondary tabular-nums', viewLabel && !model.hasCriteria && '@max-[35rem]/table:sr-only']} role="status" data-region="row-count">
        {model.hasCriteria ? t('resultCount', { shown: table.count(model.results.length), total: table.count(total) }) : t('rowCount', { count: table.count(total) })}
      </p>
    {/if}
    {#if note}
      <span class="inline-flex min-w-0 items-center gap-1.5 text-xs text-page-secondary rtl:text-sm [&_svg]:size-3.5 [&_svg]:shrink-0">
        {#if table.readOnly && viewLabel}<LockIcon/>{/if}
        <span>{@render note()}</span>
      </span>
    {/if}
  </div>
  {#if table.dataset}
    <div role="group" aria-label={t('toolbar')} class="ms-auto flex min-w-0 max-w-full items-center gap-0.5 text-page-secondary print:hidden [&_button]:cursor-pointer [&_svg]:size-4">
      <QuaternaryButton id="{id}-minimize" size="sm" icon={table.minimized ? DoubleChevronStartIcon : DoubleChevronEndIcon} class={mirrored}
        label={t(table.minimized ? 'expand' : 'minimize')} onclick={minimize}/>
      {#if !table.minimized}
        {@render trigger('filter', ListFilterIcon, t('filter'), model.ruleCount)}
        {#if !narrow}{@render trigger('sort', ArrowUpDownIcon, t('sort'), model.sorts.length)}{/if}
        <SearchField {table} id="{id}-search"/>
        {#if !narrow}
          <QuaternaryButton id="{id}-maximize" size="sm" icon={table.maximized ? ShrinkDiagonalIcon : ExpandDiagonalIcon}
            label={t(table.maximized ? 'restore' : 'maximize')} onclick={() => { table.maximized = !table.maximized }}/>
        {/if}
      {/if}
      {@render controls?.()}
      {@render trigger('settings', SlidersIcon, t('settings'))}
      {#if !table.minimized && table.readOnly && table.ownColumns}
        <Menu>
          <MenuTrigger id="{id}-add-column" aria-label={t('addColumn')} title={t('addColumn')} disabled={!table.addsColumns}
            class="flex h-8 items-center gap-0.5 rounded-md px-1.5 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-4 [&>svg:last-child]:size-3"><PlusIcon/><ArrowDownIcon/></MenuTrigger>
          <MenuContent align="end" sideOffset={6} class={popoverClass}>
            {#if hiddenColumns.length}
              <MenuGroup>
                <MenuGroupLabel class="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">{t('hiddenColumns')}</MenuGroupLabel>
                {#each hiddenColumns as column (column.id)}
                  <MenuItem class={menuItemClass} onSelect={() => model.setHidden(column.id, false)}><KindIcon kind={column.kind}/><bdi dir="auto">{column.label}</bdi></MenuItem>
                {/each}
              </MenuGroup>
              <MenuSeparator class="my-1 h-px bg-border"/>
            {/if}
            <MenuItem class={menuItemClass} onSelect={table.addColumn}><PlusIcon/>{t('newColumn')}</MenuItem>
          </MenuContent>
        </Menu>
      {/if}
      {#if !table.minimized && !table.readOnly}
        <span class="ms-1 flex shrink-0">
          <PrimaryButton size="sm" label={t('newRow')} class={[createButton, 'rounded-e-none px-2.5 text-sm font-medium']} onclick={table.addRow}/>
          <Menu>
            <MenuTrigger id="{id}-new" aria-label={t('newChoices')} class={buttonVariants({ size: 'icon-sm', class: [createButton, 'w-7 rounded-s-none border-s border-s-white/30'] })}><ArrowDownIcon/></MenuTrigger>
            <MenuContent align="end" sideOffset={6} class={popoverClass}>
              <MenuItem class={menuItemClass} onSelect={table.addColumn} disabled={!table.addsColumns}><PlusIcon/>{t('addColumn')}</MenuItem>
              <MenuItem class={menuItemClass} onSelect={() => { table.dialog = { type: 'import' } }}><FileImportIcon/>{t('importCsv')}</MenuItem>
            </MenuContent>
          </Menu>
        </span>
      {/if}
    </div>
  {/if}
</div>
