<!--
@component
The editor of one open cell. The primitive starts, saves and cancels it, so the keys are the same for every kind.
Text that is not valid stays here with its reason. A list or a calendar handles its own keys first.
-->
<script lang="ts">
  import { Input, Textarea } from '../../text_field/index.js'
  import { GridInput } from '../base/data_table.parts'
  import type { CellId } from '../base/data_table.primitive'
  import type { Column } from '../base/dataset'
  import type { DataTableController } from '../data_table.controller.svelte'
  import ChoiceField from './choice_field.svelte'
  import { CalendarButton } from '../../calendar/index.js'

  let { table, column, cell, close }: {
    /** The table that checks and keeps the value. */ table: DataTableController
    /** The column, which decides the editor. */ column: Column
    /** The row and column being edited. */ cell: CellId
    /** Close without saving text. Focus returns to the cell. */ close: () => void
  } = $props()
  const id = $props.id()
  // The grid supplies the initial text. Keep edits when validation changes the field's ARIA props.
  let draft = $state<string>()
  const { t } = $derived(table)
  const problem = $derived(table.problem?.rowId === cell.rowId && table.problem.columnId === cell.columnId ? table.problem : undefined)
  const field = 'block w-full min-w-0 resize-none bg-background px-3 py-2 text-sm outline-none'
  const shared = $derived({
    'aria-label': t('editCell', { column: column.label }),
    'aria-invalid': !!problem,
    'aria-describedby': problem ? id + '-problem' : column.kind === 'date' ? id + '-hint' : undefined,
    oninput: () => table.canceled(),
  })
</script>

<div data-cell-editor class={['absolute start-0 top-0 z-30 grid min-h-full w-full min-w-44 content-center bg-background shadow-md ring-2',
  problem ? 'ring-destructive' : 'ring-ring']}>
  {#if column.kind === 'choice'}
    <ChoiceField {table} {column} {cell} {close}/>
  {:else if column.kind === 'text'}
    <GridInput {...shared}>
      {#snippet render({ props })}
        <Textarea {...props} bind:value={draft} rows={1} dir="auto" class={[field, 'min-h-0 max-h-60 overflow-auto rounded-none border-0 whitespace-pre-wrap focus-visible:ring-0']}/>
      {/snippet}
    </GridInput>
  {:else}
    <div class="flex items-center">
      <GridInput {...shared}>
        {#snippet render({ props })}
          <Input {...props} bind:value={draft} type="text" dir="ltr" autocomplete="off" class={['rounded-none border-0 focus-visible:ring-0', field, column.kind === 'number' && 'text-right tabular-nums rtl:text-left']}
            inputmode={column.kind === 'number' ? 'decimal' : 'numeric'} placeholder={column.kind === 'date' ? t('dateHint') : undefined}/>
        {/snippet}
      </GridInput>
      {#if column.kind === 'date'}
        <span id={id + '-hint'} class="sr-only">{t('dateHint')}</span>
        {const current = $derived(table.valueOf(cell))}
        <CalendarButton locale={table.language.locale} day={typeof current === 'string' ? current : null}
          labels={{ open: t('openCalendar'), previous: t('previousMonth'), next: t('nextMonth') }}
          choose={day => { if (table.put(cell, day)) close() }}/>
      {/if}
    </div>
  {/if}
  {#if problem}
    <p id={id + '-problem'} role="alert" class="absolute start-0 top-full z-30 mt-1 w-max max-w-72 rounded-lg bg-destructive px-2.5 py-1.5 text-xs text-background shadow-md">{problem.message}</p>
  {/if}
</div>
