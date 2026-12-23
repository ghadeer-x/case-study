<!-- @component The applied search and filters as chips. Each chip opens its editor, and its own button removes it. -->
<script lang="ts">
  import { tick } from 'svelte'
  import { rulesOf } from '../base/criteria'
  import type { DataTableController } from '../data_table.controller.svelte'
  import { ContentButton, QuaternaryButton } from '../../button/index.js'
  import { CrossIcon } from '../../icon/index.js'

  let { table, id }: {
    /** The table whose criteria show. */ table: DataTableController
    /** Prefix of the toolbar IDs. */ id: string
  } = $props()
  const { t, model } = $derived(table)
  const rules = $derived(rulesOf(model.filter))
  const showsQuery = $derived(!!model.query.trim() && (!table.searching || table.minimized))
  let strip = $state<HTMLElement>()

  /** After a chip goes, focus the next one, or the control that made it. */
  async function remove(position: number, change: () => void) {
    change()
    await tick()
    const left = strip?.querySelectorAll<HTMLElement>('[data-chip-remove]') ?? []
    const next = left[Math.min(position, left.length - 1)] ?? document.getElementById(id + (table.minimized ? '-settings' : '-filter'))
    next?.focus()
  }
</script>

{#snippet chip(position: number, label: string, removeLabel: string, open: () => void, change: () => void)}
  <li class="flex min-w-0 items-center rounded-full border border-border bg-muted text-xs">
    <ContentButton class="min-w-0 cursor-pointer truncate rounded-full py-1 ps-3 pe-1 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-11" onclick={open}><bdi>{label}</bdi></ContentButton>
    <ContentButton data-chip-remove aria-label={removeLabel} class="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-border focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:size-11 [&>svg]:size-3"
      onclick={() => remove(position, change)}><CrossIcon/></ContentButton>
  </li>
{/snippet}

{#if showsQuery || rules.length}
  <div bind:this={strip} class="flex min-w-0 flex-wrap items-center gap-1.5 px-3 pb-2" data-region="data-table-criteria">
    <ul class="contents" aria-label={t('activeCriteria')}>
      {#if showsQuery}
        {@render chip(0, t('searchChip', { query: model.query }), t('clearSearch'), () => { table.minimized = false; table.searching = true }, () => model.search(''))}
      {/if}
      {#each rules as rule, position (rule.id)}
        {@render chip(position + Number(showsQuery), table.ruleText(rule), t('removeFilter', { rule: table.ruleText(rule) }), () => table.show('filter'), () => table.removeRule(rule.id))}
      {/each}
    </ul>
    {#if rules.length}
      <QuaternaryButton size="xs" label={t('clearFilters')} onclick={() => remove(0, () => model.filterBy({ ...model.filter, items: [] }))}/>
    {/if}
  </div>
{/if}
