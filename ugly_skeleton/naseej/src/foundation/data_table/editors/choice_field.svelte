<!-- @component Pick one choice by typing part of its name. Two choices can share a name and stay distinct. -->
<script lang="ts">
  import { CheckIcon } from '../../icon/index.js'
  import type { CellId } from '../base/data_table.primitive'
  import type { Column } from '../base/dataset'
  import { menuItemClass, popoverClass } from '../base/data_table.styles'
  import type { DataTableController } from '../data_table.controller.svelte'
  import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '../../../vendor/ui_sdk/index'

  let { table, column, cell, close }: {
    /** The table that keeps the value. */ table: DataTableController
    /** The choice column. */ column: Column
    /** The row and column being edited. */ cell: CellId
    /** Close the editor. */ close: () => void
  } = $props()
  const { t } = $derived(table)
  // A choice ID is never empty, so an empty value can stand for "no choice" in the list.
  const value = $derived(String(table.valueOf(cell) ?? ''))
  const items = $derived([
    ...(column.required ? [] : [{ value: '', label: t('emptyValue') }]),
    ...column.choices.map(choice => ({ value: choice.id, label: choice.label })),
  ])
  function choose(next: unknown) {
    if (typeof next === 'string' && table.put(cell, next || null)) close()
  }
  const focus = (element: HTMLElement) => {
    element.focus()
    if (element instanceof HTMLInputElement) element.select()
  }
</script>

<Combobox {items} value={value} itemToValue={item => typeof item === 'string' ? item : ''} defaultOpen filter="contains" autoHighlight="always"
  onValueChange={choose} onOpenChange={open => { if (!open) close() }}>
  <ComboboxInput {@attach focus} dir="auto" aria-label={t('editCell', { column: column.label })}
    class="block w-full min-w-0 bg-background px-3 py-2 text-sm outline-none"/>
  <ComboboxContent data-cell-popup align="start" sideOffset={4} class={[popoverClass, 'max-h-64 min-w-44']}>
    <ComboboxEmpty class="empty:hidden px-3 py-2 text-muted-foreground">{t('noChoices')}</ComboboxEmpty>
    <ComboboxList>
      {#each items as item (item.value)}
        <ComboboxItem value={item.value} label={item.label} class={[menuItemClass, 'justify-between', !item.value && 'text-muted-foreground']}>
          <bdi>{item.label}</bdi>{#if item.value === value}<CheckIcon/>{/if}
        </ComboboxItem>
      {/each}
    </ComboboxList>
  </ComboboxContent>
</Combobox>
