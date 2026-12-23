<!-- @component Build rules that all must match. The table keeps its current filter until Apply. -->
<script lang="ts">
  import { CheckField } from '../../checkbox/index.js'
  import { DateField } from '../../calendar/index.js'
  import { Input } from '../../text_field/index.js'
  import { Select } from '../../select/index.js'
  import { tick, untrack } from 'svelte'
  import { operandCount, operators } from '../base/criteria'
  import { menuItemClass } from '../base/data_table.styles'
  import { kindText, type DataTableController } from '../data_table.controller.svelte'
  import { FilterEditorController } from './filter_editor.controller.svelte'
  import KindIcon from '../grid/kind_icon.svelte'
  import { ContentButton, PrimaryButton, QuaternaryButton } from '../../button/index.js'
  import { CopyIcon, DeleteIcon, PlusIcon } from '../../icon/index.js'

  let { table, close }: {
    /** The table to filter. */ table: DataTableController
    /** Leave the editor. */ close: () => void
  } = $props()
  const editor = new FilterEditorController(untrack(() => table))
  const { t, model } = $derived(table)
  let body = $state<HTMLElement>()

  async function pick(columnId: string) {
    editor.add(columnId)
    await tick()
    ;[...body?.querySelectorAll<HTMLElement>('[data-condition]') ?? []].at(-1)?.focus()
  }
  async function pickAnother() {
    editor.picking = true
    await tick()
    body?.querySelector<HTMLElement>('[data-first]')?.focus()
  }
  async function afterRemoval() {
    await tick()
    body?.querySelector<HTMLElement>('[data-first],[data-rule] [role=combobox],[data-add]')?.focus()
  }
  function applyOnEnter(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.isComposing && editor.apply()) close()
  }
</script>

<div bind:this={body} class="grid min-w-0 gap-2 p-1">
  {#each editor.rules as rule, position (rule.id)}
    {const column = $derived(table.column(rule.columnId))}
    {#if column}
      <div data-rule role="group" aria-label={t(position ? 'and' : 'where')} class="grid min-w-0 gap-1.5 rounded-xl border border-border p-2">
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="w-12 shrink-0 truncate text-xs text-muted-foreground">{t(position ? 'and' : 'where')}</span>
          <Select class="flex-1" aria-label={t('column')} value={rule.columnId} onValueChange={value => editor.changeColumn(rule, value)}
            items={model.arranged.map(option => ({ value: option.id, label: option.label }))}/>
          <QuaternaryButton size="sm" icon={CopyIcon} label={t('duplicateRule')} onclick={() => editor.duplicate(rule)}/>
          <QuaternaryButton size="sm" icon={DeleteIcon} label={t('removeRule')} onclick={() => { editor.remove(rule); void afterRemoval() }}/>
        </div>
        <div class="flex min-w-0 flex-wrap items-center gap-1.5 ps-[3.375rem]">
          <Select data-condition class="min-w-32 flex-1" aria-label={t('condition')} bind:value={rule.operator}
            items={operators[column.kind].map(operator => ({ value: operator, label: table.conditionText(column, operator) }))}/>
          {#if operandCount(rule.operator) === 'many'}
            <div role="group" aria-label={t('value')} class="grid max-h-36 w-full gap-0.5 overflow-auto">
              {#each column.choices as choice (choice.id)}
                <label class="flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-2 hover:bg-muted pointer-coarse:min-h-11">
                  <CheckField checked={rule.choices.includes(choice.id)}
                    onCheckedChange={checked => { rule.choices = checked ? [...rule.choices, choice.id] : rule.choices.filter(id => id !== choice.id) }}/><bdi>{choice.label}</bdi>
                </label>
              {/each}
            </div>
          {:else}
            {#each Array.from({ length: Number(operandCount(rule.operator)) }, (_, at) => at) as at (at)}
              {const label = $derived(t(operandCount(rule.operator) === 2 ? at ? 'to' : 'from' : 'value'))}
              {#if column.kind === 'date' || column.kind === 'time'}
                <DateField class="min-w-0 flex-1 basis-40" bind:value={rule.texts[at]} aria-label={label} onkeydown={applyOnEnter}/>
              {:else}
                <Input class="min-w-28 flex-1" dir={column.kind === 'text' ? 'auto' : 'ltr'} type="text"
                  inputmode={column.kind === 'number' ? 'decimal' : undefined} autocomplete="off" bind:value={rule.texts[at]}
                  aria-label={label} onkeydown={applyOnEnter}/>
              {/if}
            {/each}
          {/if}
        </div>
      </div>
    {/if}
  {/each}

  {#if editor.picking}
    <div class="grid min-w-0 gap-1">
      <Input data-first dir="auto" type="text" autocomplete="off" aria-label={t('findColumn')} placeholder={t('findColumn')} bind:value={editor.query}
        onkeydown={event => { if (event.key === 'Enter' && !event.isComposing && editor.columns[0]) void pick(editor.columns[0].id) }}/>
      <ul class="grid max-h-56 overflow-auto">
        {#each editor.columns as column (column.id)}
          <li><ContentButton class={[menuItemClass, 'cursor-pointer hover:bg-accent focus-visible:bg-accent']} onclick={() => pick(column.id)}>
            <KindIcon kind={column.kind}/><bdi class="min-w-0 flex-1 truncate">{column.label}</bdi><span class="sr-only">{t(kindText[column.kind])}</span>
          </ContentButton></li>
        {:else}
          <li class="px-3 py-2 text-muted-foreground" role="status">{t('noColumns')}</li>
        {/each}
      </ul>
    </div>
  {:else}
    <div><QuaternaryButton data-add size="sm" icon={PlusIcon} showLabel label={t('addRule')} onclick={pickAnother}/></div>
  {/if}

  {#if editor.rules.length || model.ruleCount}
    {#if !editor.complete}<p class="px-2 text-xs text-muted-foreground">{t('ruleIncomplete')}</p>{/if}
    <div class="flex flex-wrap items-center justify-end gap-1.5 border-t border-border pt-2">
      {#if model.ruleCount}
        <QuaternaryButton size="sm" class="me-auto" label={t('clearFilters')} onclick={() => { model.filterBy({ ...model.filter, items: [] }); close() }}/>
      {/if}
      <QuaternaryButton size="sm" label={t('cancel')} onclick={close}/>
      <PrimaryButton size="sm" label={t('apply')} state={editor.complete ? 'active' : 'disabled'} onclick={() => { if (editor.apply()) close() }}/>
    </div>
  {/if}
</div>
