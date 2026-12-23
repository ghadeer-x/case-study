<!--
@component
Search that grows in place. The field keeps focus while results change. Escape or leaving it folds it away and keeps the
text, which then shows as a chip.
-->
<script lang="ts">
  import { Input } from '../../text_field/index.js'
  import type { DataTableController } from '../data_table.controller.svelte'
  import { QuaternaryButton } from '../../button/index.js'
  import { CrossIcon, SearchIcon } from '../../icon/index.js'

  let { table, id }: {
    /** The table to search. */ table: DataTableController
    /** ID of the trigger. */ id: string
  } = $props()
  const { t, model } = $derived(table)
  let input = $state<HTMLInputElement | null>(null)
  const open = (element: HTMLInputElement) => {
    element.focus()
    element.select()
  }
  function fold() {
    table.searching = false
  }
</script>

<div role="search" class={['flex min-w-0 items-center', table.searching && 'w-60 max-w-full rounded-4xl border border-input bg-input/30 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50']}
  onfocusout={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) fold() }}>
  <QuaternaryButton {id} size="sm" icon={SearchIcon} label={t('search')} aria-expanded={table.searching}
    class={[!table.searching && model.query && 'text-primary']}
    onmousedown={event => { if (table.searching) event.preventDefault() }}
    onclick={() => { table.searching = !table.searching }}/>
  {#if table.searching}
    <Input bind:ref={input} {@attach open} type="text" dir="auto" aria-label={t('search')} placeholder={t('searchPlaceholder')} autocomplete="off"
      class="h-8 w-full min-w-0 flex-1 border-0 bg-transparent ps-0 pe-2 text-sm outline-none focus-visible:ring-0 dark:bg-transparent" value={model.query}
      oninput={event => model.search(event.currentTarget.value)}
      onkeydown={event => {
        if (event.key !== 'Escape' || event.isComposing) return
        event.preventDefault()
        event.stopPropagation()
        document.getElementById(id)?.focus()
        fold()
      }}/>
    {#if model.query}
      <QuaternaryButton size="xs" class="me-1" icon={CrossIcon} label={t('clearSearch')} onclick={() => { model.search(''); input?.focus() }}/>
    {/if}
  {/if}
</div>
