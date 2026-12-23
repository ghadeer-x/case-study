<!-- @component The ordered sort keys. Each change applies at once, and the headers show the same priorities. -->
<script lang="ts">
  import { Select } from '../../select/index.js'
  import { tick } from 'svelte'
  import type { Sort } from '../base/table_model.svelte'
  import type { DataTableController } from '../data_table.controller.svelte'
  import { QuaternaryButton } from '../../button/index.js'
  import { ArrowDownIcon, ArrowUpIcon, DeleteIcon } from '../../icon/index.js'

  let { table }: { /** The table to sort. */ table: DataTableController } = $props()
  const { t, model } = $derived(table)
  const unused = $derived(model.arranged.filter(column => !model.sortOf(column.id)))
  let body = $state<HTMLElement>()

  function change(position: number, next: Partial<Sort>) {
    model.sortBy(model.sorts.map((sort, at) => at === position ? { ...sort, ...next } : sort))
  }
  function move(position: number, by: -1 | 1) {
    const sorts = [...model.sorts]
    ;[sorts[position], sorts[position + by]] = [sorts[position + by], sorts[position]]
    model.sortBy(sorts)
  }
  async function remove(position: number) {
    model.sortBy(model.sorts.filter((_, at) => at !== position))
    await tick()
    body?.querySelector<HTMLElement>('[role=combobox]')?.focus()
  }
</script>

<div bind:this={body} class="grid min-w-0 gap-1.5 p-1">
  <ol class="grid gap-1.5">
    {#each model.sorts as sort, position (sort.columnId)}
      <li class="flex min-w-0 flex-wrap items-center gap-1 rounded-xl border border-border p-1.5">
        <Select class="min-w-28 flex-1" aria-label={t('column')} value={sort.columnId} onValueChange={columnId => change(position, { columnId })}
          items={model.arranged.filter(column => column.id === sort.columnId || unused.includes(column))
            .map(column => ({ value: column.id, label: column.label }))}/>
        <Select class="min-w-28 flex-1" aria-label={t('direction')} value={sort.descending ? 'descending' : 'ascending'}
          onValueChange={value => change(position, { descending: value === 'descending' })}
          items={[{ value: 'ascending', label: t('ascending') }, { value: 'descending', label: t('descending') }]}/>
        <span class="flex">
          <QuaternaryButton size="sm" icon={ArrowUpIcon} label={t('moveUp')} state={position ? 'active' : 'disabled'} onclick={() => move(position, -1)}/>
          <QuaternaryButton size="sm" icon={ArrowDownIcon} label={t('moveDown')} state={position < model.sorts.length - 1 ? 'active' : 'disabled'} onclick={() => move(position, 1)}/>
          <QuaternaryButton size="sm" icon={DeleteIcon} label={t('removeSort')} onclick={() => remove(position)}/>
        </span>
      </li>
    {/each}
  </ol>
  {#if !model.sorts.length}<p class="px-2 py-1 text-muted-foreground">{t('noSorts')}</p>{/if}
  {#if unused.length}
    <Select class="w-full" aria-label={t('addSort')} value=""
      onValueChange={columnId => model.sortBy([...model.sorts, { columnId, descending: false }])}
      items={[
        { value: '', disabled: true, label: t('addSort') },
        ...unused.map(column => ({ value: column.id, label: column.label })),
      ]}/>
  {/if}
  {#if model.sorts.length}<div><QuaternaryButton size="sm" label={t('clearSorts')} onclick={() => { model.sortBy([]); void tick().then(() => body?.querySelector<HTMLElement>('[role=combobox]')?.focus()) }}/></div>{/if}
</div>
