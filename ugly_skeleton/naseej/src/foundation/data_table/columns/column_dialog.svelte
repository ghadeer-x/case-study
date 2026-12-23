<!-- @component Add a column, or change its name, type and choices. A conversion shows its result and what it clears. -->
<script lang="ts">
  import { SwitchField } from '../../switch/index.js'
  import { Input } from '../../text_field/index.js'
  import { Select } from '../../select/index.js'
  import { tick, untrack } from 'svelte'
  import { ColumnDialogController } from './column_dialog.controller.svelte'
  import { kinds, type KindId } from '../base/dataset'
  import { labelClass } from '../base/data_table.styles'
  import { kindText, type DataTableController, type TableDialog as Target } from '../data_table.controller.svelte'
  import TableDialog from '../dialog/table_dialog.svelte'
  import { PrimaryButton, QuaternaryButton, SecondaryButton } from '../../button/index.js'
  import { ArrowEndIcon, DeleteIcon, PlusIcon } from '../../icon/index.js'

  let { table, target, close }: {
    /** The table that owns the column. */ table: DataTableController
    /** The column to change, or the place for a new one. */ target: Extract<Target, { type: 'column' }>
    /** Leave without saving. */ close: () => void
  } = $props()
  const form = new ColumnDialogController(untrack(() => table), untrack(() => target))
  const { t } = $derived(table)
  const id = $props.id()
  let list = $state<HTMLElement>()
  const cleared = $derived(form.conversion?.failures.length ?? 0)

  function save() {
    if (form.save()) close()
  }
  async function addChoice(at?: number) {
    form.addChoice(at)
    await tick()
    list?.querySelectorAll('input')[at ?? form.choices.length - 1]?.focus()
  }
</script>

<TableDialog title={form.column ? t('editColumnTitle', { column: form.column.label }) : t('newColumn')} {t} {close} initialFocus="#{CSS.escape(id)}-name">
  <label class={labelClass}>{t('columnName')}
    <Input id="{id}-name" dir="auto" autocomplete="off" bind:value={form.label} aria-describedby={form.nameProblem ? id + '-needed' : undefined}
      onkeydown={event => { if (event.key === 'Enter' && !event.isComposing) save() }}/>
    {#if form.nameProblem}<span id="{id}-needed" class="text-xs font-normal text-muted-foreground">{t(form.nameProblem)}</span>{/if}
  </label>
  <div class={labelClass}>
    <Select class="w-full" label={t('columnType')} value={form.kind} onValueChange={value => form.changeKind(value as KindId)}
      items={kinds.map(kind => ({ value: kind, label: t(kindText[kind]) }))}/>
  </div>

  {#if form.kind === 'choice'}
    <fieldset class="grid gap-1.5">
      <legend class="mb-1.5 text-sm font-medium">{t('choices')}</legend>
      <p class="text-xs text-muted-foreground">{t('choicesHint')}</p>
      <ul bind:this={list} class="grid max-h-60 gap-1.5 overflow-auto p-1">
        {#each form.choices as choice, position (choice.id)}
          <li class="flex items-center gap-1">
            <Input dir="auto" autocomplete="off" aria-label="{t('choice')} {table.count(position + 1)}" value={choice.label}
              oninput={event => form.nameChoice(choice.id, event.currentTarget.value)}
              onkeydown={event => { if (event.key === 'Enter' && !event.isComposing) void addChoice(position + 1) }}/>
            <QuaternaryButton size="sm" icon={DeleteIcon} label={t('removeChoice')} onclick={() => form.removeChoice(choice.id)}/>
          </li>
        {/each}
      </ul>
      <div><QuaternaryButton size="sm" icon={PlusIcon} showLabel label={t('addChoice')} onclick={() => addChoice()}/></div>
      {#if form.choicesMissing}<p class="text-xs text-muted-foreground">{t('choicesNeeded')}</p>{/if}
    </fieldset>
  {/if}

  <label class="flex min-h-9 cursor-pointer items-center gap-3 font-medium"><span class="flex-1">{t('required')}</span>
    <SwitchField checked={form.required} onCheckedChange={checked => { form.required = checked }}/>
  </label>
  {#if form.empties}<p class="text-destructive" role="alert">{t('requiredEmpty', { count: table.count(form.empties) })}</p>{/if}

  {#if form.conversion}
    <section class="grid gap-2 rounded-xl bg-muted p-3" aria-live="polite" data-region="conversion">
      {#if form.conversion.samples.length}
        <table class="w-full table-fixed text-sm">
          <thead class="sr-only"><tr><th>{t('before')}</th><th></th><th>{t('after')}</th></tr></thead>
          <tbody>
            {#each form.conversion.samples as sample, position (position)}
              <tr><td class="truncate py-0.5"><bdi>{sample.before}</bdi></td>
                <td class="w-8 text-muted-foreground [&>svg]:size-4 rtl:[&>svg]:-scale-x-100"><ArrowEndIcon/></td>
                <td class="truncate py-0.5"><bdi>{sample.after || t('emptyValue')}</bdi></td></tr>
            {/each}
          </tbody>
        </table>
      {/if}
      {#if cleared}<p class="text-destructive">{t('conversionFails', { count: table.count(cleared) })}</p>
        <p class="truncate text-xs text-muted-foreground"><bdi>{[...new Set(form.conversion.failures)].slice(0, 5).join(' · ')}</bdi></p>
      {:else}<p>{t('conversionFits', { count: table.count(form.conversion.values.size) })}</p>{/if}
    </section>
  {/if}

  {#snippet actions()}
    <SecondaryButton size="sm" label={t('cancel')} onclick={close}/>
    <PrimaryButton size="sm" intent={cleared ? 'destructive' : 'default'} state={form.ready ? 'active' : 'disabled'} onclick={save}
      label={cleared ? t('convertAndClear', { count: table.count(cleared) }) : t('save')}/>
  {/snippet}
</TableDialog>
