<!-- @component Choose visible business and system properties for this view. One column always stays visible. -->
<script lang="ts">
  import { SwitchField } from '../../switch/index.js'
  import type { Column } from '../base/dataset'
  import { Input } from '../../text_field/index.js'
  import type { DataTableController } from '../data_table.controller.svelte'
  import KindIcon from '../grid/kind_icon.svelte'
  import { QuaternaryButton } from '../../button/index.js'
  import { ArrowDownIcon, ArrowUpIcon } from '../../icon/index.js'

  let { table }: { /** The table whose columns show. */ table: DataTableController } = $props()
  const { t, model } = $derived(table)
  let query = $state('')
  const found = $derived(model.arranged.filter(column => column.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  const business = $derived(found.filter(column => !table.isSystem(column.id)))
  const system = $derived(found.filter(column => table.isSystem(column.id)))
</script>

{#snippet properties(columns: readonly Column[], title?: string)}
  {#if columns.length}
    {#if title}<h3 class="px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground rtl:text-sm">{title}</h3>{/if}
    <ul aria-label={title} class="grid">
      {#each columns as column (column.id)}
        <li class="flex min-w-0 items-center gap-1 rounded-lg ps-2 hover:bg-muted">
          <label class="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 pointer-coarse:min-h-11 [&>svg]:size-4 [&>svg]:shrink-0">
            <SwitchField aria-label={t('showColumn', { column: column.label })} checked={!model.isHidden(column.id)}
              disabled={table.locked || !model.isHidden(column.id) && !model.canHide(column.id)}
              onCheckedChange={checked => model.setHidden(column.id, !checked)}/>
            <KindIcon kind={column.kind}/><bdi class="min-w-0 flex-1 wrap-anywhere">{column.label}</bdi>
          </label>
          <QuaternaryButton size="xs" icon={ArrowUpIcon} label={t('moveBefore')} aria-label="{t('moveBefore')}: {column.label}" state={!table.locked && model.neighbor(column.id, -1) ? 'active' : 'disabled'} onclick={() => model.move(column.id, -1)}/>
          <QuaternaryButton size="xs" icon={ArrowDownIcon} label={t('moveAfter')} aria-label="{t('moveAfter')}: {column.label}" state={!table.locked && model.neighbor(column.id, 1) ? 'active' : 'disabled'} onclick={() => model.move(column.id, 1)}/>
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<div class="grid min-w-0 gap-1 p-1">
  <Input data-first dir="auto" type="text" autocomplete="off" aria-label={t('findColumn')} placeholder={t('findColumn')} bind:value={query}/>
  {#if table.locked}<p class="px-2 py-1 text-xs text-muted-foreground">{t('layoutLocked')}</p>{/if}
  <div class="max-h-80 overflow-auto sm:max-h-96">
    {@render properties(business, model.arranged.some(column => table.isSystem(column.id)) ? t('businessProperties') : undefined)}
    {@render properties(system, t('systemProperties'))}
    {#if !found.length}<p class="px-3 py-2 text-muted-foreground" role="status">{t('noColumns')}</p>{/if}
  </div>
  <div class="flex flex-wrap gap-1 border-t border-border pt-1.5">
    <QuaternaryButton size="sm" label={t('showAll')} state={table.locked ? 'disabled' : 'active'} onclick={() => model.showAll()}/>
    <QuaternaryButton size="sm" label={t('resetLayout')} state={table.locked ? 'disabled' : 'active'} onclick={() => model.resetLayout()}/>
  </div>
</div>
