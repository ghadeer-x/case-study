<!-- @component Choose the rows, columns and text of a CSV file, then download it. -->
<script lang="ts">
  import { SwitchField } from '../../switch/index.js'
  import { CheckField } from '../../checkbox/index.js'
  import { Input } from '../../text_field/index.js'
  import { Select } from '../../select/index.js'
  import { untrack } from 'svelte'
  import { delimiters, type Delimiter } from '../base/csv'
  import { labelClass, radioClass, radioIndicatorClass } from '../base/data_table.styles'
  import { CsvExportController } from './csv_export.controller.svelte'
  import type { RowScope, ValueStyle } from './export_batch'
  import type { DataTableController } from '../data_table.controller.svelte'
  import TableDialog from '../dialog/table_dialog.svelte'
  import { PrimaryButton, SecondaryButton } from '../../button/index.js'
  import { Radio, RadioGroup, RadioIndicator } from '../../../vendor/ui_sdk/index'

  let { table, close }: {
    /** The table to export. */ table: DataTableController
    /** Leave the dialog. */ close: () => void
  } = $props()
  const work = new CsvExportController(untrack(() => table))
  const { t, model } = $derived(table)
  const id = $props.id()
  const separators = { ',': 'comma', ';': 'semicolon', '\t': 'tab' } as const
  const scopes = { filtered: 'exportFiltered', all: 'exportAll', selected: 'exportSelected', page: 'exportPage' } as const satisfies Record<RowScope, string>
  const styles = [['data', 'dataValues', 'dataValuesHint'], ['displayed', 'displayedValues', 'displayedHint']] as const satisfies readonly (readonly [ValueStyle, string, string])[]
  const option = 'flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 hover:bg-muted pointer-coarse:min-h-11'
</script>

<TableDialog title={t('exportCsv')} {t} {close} width="44rem" initialFocus='[role="radio"][aria-checked="true"]'>
  <div class="grid gap-5 sm:grid-cols-2">
    <RadioGroup class="grid content-start gap-0.5" aria-labelledby="{id}-scope" value={work.scope}
      onValueChange={next => { if (next) work.scope = next }}>
      <span id="{id}-scope" class="mb-1 font-medium">{t('rows')}</span>
      {#each work.scopes as { scope, count } (scope)}
        <label class={option}>
          <Radio value={scope} class={radioClass}><RadioIndicator class={radioIndicatorClass}/></Radio>
          <span class="flex-1">{t(scopes[scope])}{#if scope === 'selected' && model.selectedElsewhere}<span class="block text-xs text-muted-foreground">{t('selectedHidden', { count: table.count(model.selectedElsewhere) })}</span>{/if}</span>
          <span class="text-muted-foreground tabular-nums">{table.count(count)}</span></label>
      {/each}
    </RadioGroup>
    <RadioGroup class="grid content-start gap-0.5" aria-labelledby="{id}-style" value={work.style}
      onValueChange={next => { if (next) work.style = next }}>
      <span id="{id}-style" class="mb-1 font-medium">{t('values')}</span>
      {#each styles as [style, label, hint] (style)}
        <label class={[option, 'items-start py-2']}>
          <Radio value={style} class={[radioClass, 'mt-0.5']}><RadioIndicator class={radioIndicatorClass}/></Radio>
          <span>{t(label)}<span class="block text-xs text-muted-foreground">{t(hint)}</span></span></label>
      {/each}
    </RadioGroup>
  </div>

  <fieldset class="min-w-0"><legend class="mb-1 font-medium">{t('columns')}</legend>
    <div class="grid max-h-48 overflow-auto sm:grid-cols-2">
      {#each work.choices as column (column.id)}
        <label class={option}>
          <CheckField checked={work.includes(column.id)} onCheckedChange={checked => work.include(column.id, checked === true)}/>
          <bdi class="min-w-0 flex-1 truncate">{column.label}</bdi>
        </label>
      {/each}
    </div>
  </fieldset>

  <div class="grid gap-4 sm:grid-cols-[1fr_auto]">
    <label class={labelClass}>{t('fileName')}<Input dir="auto" autocomplete="off" bind:value={work.name}/></label>
    <div class={labelClass}>
      <Select class="w-full" label={t('separator')} value={work.delimiter}
        onValueChange={value => { work.delimiter = value as Delimiter }}
        items={delimiters.map(value => ({ value, label: t(separators[value]) }))}/>
    </div>
  </div>
  <div class="grid gap-1">
    <label class="flex min-h-9 cursor-pointer items-center gap-3"><span class="flex-1">{t('byteOrderMark')}</span>
      <SwitchField checked={work.byteOrderMark} onCheckedChange={checked => { work.byteOrderMark = checked }}/></label>
    <label class="flex min-h-9 cursor-pointer items-center gap-3"><span class="flex-1">{t('protectFormulas')}<span class="block text-xs text-muted-foreground">{t('protectHint')}{#if work.protectedCells}<bdi class="ms-1 font-medium">({table.count(work.protectedCells)})</bdi>{/if}</span></span>
      <SwitchField checked={work.protect} onCheckedChange={checked => { work.protect = checked }}/></label>
  </div>
  <section class="min-w-0"><h3 class="mb-1 font-medium">{t('headerPreview')}</h3>
    <p class="truncate rounded-xl bg-muted px-3 py-2 font-mono text-xs" dir="auto" data-region="header-preview">{work.header}</p></section>
  {#if work.empty}<p class="text-muted-foreground" role="status">{t('emptyExport')}</p>{/if}
  {#if work.failed}<p class="text-destructive" role="alert">{t('exportFailed')}</p>{/if}

  {#snippet actions()}
    <span class="me-auto min-w-0 truncate text-xs text-muted-foreground"><bdi>{work.fileName}</bdi> · {t('rowCount', { count: table.count(work.rows.length) })}</span>
    <SecondaryButton size="sm" label={t('cancel')} onclick={close}/>
    <PrimaryButton size="sm" label={t('download')} state={work.empty ? 'disabled' : 'active'} onclick={() => { if (work.download()) close() }}/>
  {/snippet}
</TableDialog>
