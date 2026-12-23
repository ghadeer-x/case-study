<!--
@component
Choose a CSV, check how it reads, match its columns and confirm. The file is checked again after every change, and the
table stays as it is until the person confirms.
-->
<script lang="ts">
  import { SwitchField } from '../../switch/index.js'
  import { Input } from '../../text_field/index.js'
  import { Progress } from '../../progress/index.js'
  import { Select } from '../../select/index.js'
  import { onDestroy, tick, untrack } from 'svelte'
  import { kinds, type KindId } from '../base/dataset'
  import { delimiters, type Delimiter } from '../base/csv'
  import { labelClass } from '../base/data_table.styles'
  import { CsvImportController, PREVIEW, type Operation } from './csv_import.controller.svelte'
  import type { Destination, SourceColumn } from './import_batch'
  import { kindText, type DataTableController } from '../data_table.controller.svelte'
  import TableDialog from '../dialog/table_dialog.svelte'
  import { buttonVariants } from '../../../vendor/shadcn/components/ui/button/index.js'
  import { PrimaryButton, QuaternaryButton, SecondaryButton } from '../../button/index.js'
  import { ArrowEndIcon, FileImportIcon } from '../../icon/index.js'
  import { FileInput, FileInputDropzone, FileInputTrigger } from '../../../vendor/ui_sdk/index'

  let { table, file, close }: {
    /** The table that receives the rows. */ table: DataTableController
    /** A file that was dropped on the table. */ file?: File
    /** Leave without importing. */ close: () => void
  } = $props()
  const work = new CsvImportController(untrack(() => table))
  const { t } = $derived(table)
  const id = $props.id()
  const separators = { ',': 'comma', ';': 'semicolon', '\t': 'tab' } as const
  const ISSUES = 50
  const existing = $derived(table.dataset?.rows.length ?? 0)
  const destinations = $derived([
    ...(work.operation === 'replace'
      ? kinds.map(kind => ({ value: 'new:' + kind, label: t(kindText[kind]) }))
      : work.targets.map(column => ({ value: column.id, label: column.label }))),
    { value: 'skip', label: t('skipColumn') },
  ])
  const size = $derived.by(() => {
    const bytes = work.file?.size ?? 0, [unit, scale] = bytes < 1000 ? ['byte', 1] : bytes < 1_000_000 ? ['kilobyte', 1000] : ['megabyte', 1_000_000]
    return new Intl.NumberFormat(table.language.locale, { style: 'unit', unit: String(unit), maximumFractionDigits: 1 }).format(bytes / Number(scale))
  })
  const problem = $derived.by(() => {
    const { problem } = work
    if (!problem) return
    if (problem.code === 'uneven') return t('fileUneven', { record: table.count(problem.record), expected: table.count(problem.expected), found: table.count(problem.found) })
    if (problem.code === 'malformed') return t('fileMalformed', { record: table.count(problem.record) })
    return t(problem.code === 'empty' ? 'fileEmpty' : 'fileUnreadable')
  })
  let issues = $state<HTMLElement>()

  untrack(() => { if (file) void work.choose(file) })
  onDestroy(() => work.dispose())

  const read = (value: string): Destination => value === 'skip' ? { type: 'skip' }
    : value.startsWith('new:') ? { type: 'new', kind: value.slice(4) as KindId } : { type: 'column', columnId: value }
  const write = ({ destination }: SourceColumn) => destination.type === 'skip' ? 'skip' : destination.type === 'new' ? 'new:' + destination.kind : destination.columnId

  function finish(validOnly = false) {
    if (work.confirm(validOnly)) close()
  }
  /** A corrected record leaves the list, so the next correction takes focus. */
  async function correct(issue: Parameters<CsvImportController['correct']>[0], text: string) {
    await work.correct(issue, text)
    await tick()
    if (document.activeElement === document.body) (issues?.querySelector('input') ?? document.querySelector<HTMLElement>('[data-import-confirm]'))?.focus()
  }
</script>

{#snippet trigger(label: string, primary: boolean)}
  <FileInputTrigger data-choose-file class={buttonVariants({ variant: primary ? 'default' : 'ghost', size: 'sm' })}>{#if primary}<FileImportIcon/>{/if}{label}</FileInputTrigger>
{/snippet}

<TableDialog title={t('importCsv')} {t} {close} width="54rem" initialFocus="[data-choose-file]">
  <FileInput accept=".csv,.tsv,text/csv,text/tab-separated-values" value={[]} announcement={() => null}
    onValueChange={([next]) => { if (next) void work.choose(next) }} onReject={([rejected]) => work.refuse(rejected.file)}>
    <FileInputDropzone class="rounded-2xl border border-dashed border-input transition-colors data-dragging:border-ring data-dragging:bg-accent">
      {#if work.file}
        <div class="flex min-w-0 flex-wrap items-center gap-2 px-4 py-2">
          <span class="min-w-0 flex-1 truncate font-medium">{t('fileSummary', { name: work.file.name, size })}</span>
          {@render trigger(t('anotherFile'), false)}
        </div>
      {:else}
        <div class="grid place-items-center gap-3 px-4 py-12 text-center">
          <p class="text-muted-foreground">{t('dropFile')}</p>
          {@render trigger(t('chooseFile'), true)}
        </div>
      {/if}
    </FileInputDropzone>
  </FileInput>
  {#if problem}<p class="text-destructive" role="alert">{problem}</p>{/if}

  {#if work.file && (work.records.length || problem && work.problem?.code !== 'unreadable' && work.problem?.code !== 'empty')}
    <div class="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div class={labelClass}>
        <Select class="w-full" label={t('separator')} value={work.delimiter}
          onValueChange={value => work.separateBy(value as Delimiter)}
          items={delimiters.map(value => ({ value, label: t(separators[value]) }))}/>
      </div>
      <label class="flex min-h-9 cursor-pointer items-center gap-2.5 font-medium">
        <SwitchField checked={work.hasHeader} onCheckedChange={checked => work.takeHeader(checked)}/>{t('firstRowHeaders')}
      </label>
      {#if table.dataset}
        <div class={[labelClass, 'ms-auto']}>
          <Select class="w-full" label={t('operation')} value={work.operation}
            onValueChange={value => work.change(value as Operation)}
            items={[{ value: 'append', label: t('append') }, { value: 'replace', label: t('replace') }]}/>
        </div>
      {/if}
    </div>
  {/if}

  {#if work.records.length}
    {#if work.operation === 'replace' && existing}<p class="text-destructive" data-region="replace-hint">{t('replaceHint', { count: table.count(existing) })}</p>{/if}

    <section class="grid min-w-0 gap-2" aria-labelledby="{id}-mapping">
      <h3 id="{id}-mapping" class="font-medium">{t('columns')}</h3>
      <div class="min-w-0 overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-start max-sm:block sm:min-w-136">
          <thead class="text-xs text-muted-foreground max-sm:sr-only"><tr>
            <th scope="col" class="px-3 py-2 text-start font-medium">{t('fileColumn')}</th>
            <th scope="col" class="px-3 py-2 text-start font-medium">{t('samples')}</th>
            <th scope="col" class="px-3 py-2 text-start font-medium">{t('goesTo')}</th>
          </tr></thead>
          <tbody class="max-sm:block">
            {#each work.sources as source (source.position)}
              <tr class="border-t border-border align-top max-sm:grid max-sm:grid-cols-2 max-sm:first:border-t-0">
                <th scope="row" class="max-w-44 px-3 py-2.5 text-start font-medium">
                  <span class="block truncate"><bdi>{source.label}</bdi></span>
                  {#if work.hasHeader && (source.duplicate || !source.header)}<span class="text-xs font-normal text-muted-foreground">{t(source.duplicate ? 'repeatedHeader' : 'blankHeader')}</span>{/if}
                </th>
                <td class="max-w-64 px-3 py-2.5 text-muted-foreground">
                  {#each work.samplesOf(source) as sample, position (position)}<span class="flex min-w-0 items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:shrink-0"><bdi class="truncate">{sample.text}</bdi>{#if sample.after}<ArrowEndIcon class="rtl:-scale-x-100"/><bdi class="truncate text-foreground">{sample.after}</bdi>{/if}</span>{/each}
                </td>
                <td class="col-span-2 px-3 py-1.5">
                  <Select class="w-full" aria-label="{t('goesTo')}: {source.label}" value={write(source)}
                    items={destinations} onValueChange={value => work.map(source.position, read(value))}/>
                  {#if source.destination.type === 'new' && source.suggestion && source.suggestion !== 'text' && source.suggestion !== source.destination.kind}
                    {const suggestion = $derived(source.suggestion)}
                    <p class="flex flex-wrap items-center gap-x-1 ps-2 text-xs text-muted-foreground">{t('looksLike', { kind: t(kindText[suggestion]) })}
                      <QuaternaryButton size="xs" label={t('useSuggestion')} aria-label="{t('useSuggestion')}: {source.label}, {t(kindText[suggestion])}" onclick={() => work.map(source.position, { type: 'new', kind: suggestion })}/></p>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#each work.mapping as issue, position (position)}
        <p class="text-destructive" role="alert">{issue.code === 'nothing_mapped' ? t('nothingMapped')
          : t(issue.code === 'same_destination' ? 'sameDestination' : 'requiredUnmapped', { column: table.column(issue.columnId)?.label ?? '' })}</p>
      {/each}
    </section>

    <section class="grid min-w-0 gap-2" aria-labelledby="{id}-preview">
      <h3 id="{id}-preview" class="font-medium">{t('previewTitle', { count: table.count(Math.min(PREVIEW, work.body.length)) })}</h3>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -- A scrolling region needs keyboard access. -->
      <div role="region" aria-labelledby="{id}-preview" tabindex="0" class="max-h-56 min-w-0 overflow-auto rounded-xl border border-border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <table class="min-w-full border-separate border-spacing-0 text-xs" data-region="preview">
          <thead><tr>{#each work.sources as source (source.position)}<th scope="col" class="sticky top-0 border-b border-border bg-muted px-3 py-2 text-start font-medium whitespace-nowrap"><bdi>{source.label}</bdi></th>{/each}</tr></thead>
          <tbody>
            {#each work.body.slice(0, PREVIEW) as record, row (row)}
              <tr>{#each record as text, column (column)}<td class="max-w-64 truncate border-b border-border px-3 py-1.5"><bdi>{text}</bdi></td>{/each}</tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    {#if work.checked}
      <section class="grid min-w-0 gap-2" data-region="check">
        <p><span class="font-medium">{t('validRows', { count: table.count(work.checked.valid) })}</span>{#if work.checked.rejected.length}<span class="ms-3 font-medium text-destructive" role="alert">{t('invalidRows', { count: table.count(work.checked.rejected.length) })}</span>{/if}</p>
        {#if work.checked.issues.length}
          <div class="flex items-center gap-2"><h3 class="flex-1 font-medium">{t('problems')}</h3>
            <QuaternaryButton size="sm" label={t('downloadRejected')} onclick={() => work.downloadRejected()}/></div>
          <ul bind:this={issues} class="grid max-h-64 gap-2 overflow-auto p-1">
            {#each work.checked.issues.slice(0, ISSUES) as issue (issue.record + ':' + issue.position)}
              <li><label class="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[1fr_14rem]">
                <span class="min-w-0"><span class="block font-medium">{t('issueAt', { record: table.count(issue.record), column: issue.label })}</span>
                  <span class="block truncate text-xs text-muted-foreground"><bdi>{issue.text || t('emptyValue')}</bdi> · {table.why(issue.code)}</span></span>
                <Input dir="auto" autocomplete="off" aria-label="{t('correctedValue')}: {t('issueAt', { record: table.count(issue.record), column: issue.label })}" value={issue.text}
                  onchange={event => correct(issue, event.currentTarget.value)}/>
              </label></li>
            {/each}
          </ul>
          {#if work.checked.issues.length > ISSUES}<p class="text-xs text-muted-foreground">{t('moreIssues', { count: table.count(work.checked.issues.length - ISSUES) })}</p>{/if}
        {/if}
      </section>
    {/if}
  {/if}

  {#snippet actions()}
    {#if work.busy}
      <div class="me-auto flex min-w-40 items-center gap-3 text-xs text-muted-foreground">{t(work.busy)}<Progress aria-label={t(work.busy)} max={1} value={work.progress}/></div>
    {/if}
    <SecondaryButton size="sm" label={t('cancel')} onclick={close}/>
    {#if work.validOnly}<SecondaryButton size="sm" label={t('validOnly', { count: table.count(work.validOnly) })} onclick={() => finish(true)}/>{/if}
    <PrimaryButton data-import-confirm size="sm" state={work.ready ? 'active' : 'disabled'} onclick={() => finish()}
      intent={work.operation === 'replace' && existing ? 'destructive' : 'default'} label={t('importRows', { count: table.count(work.checked?.valid ?? 0) })}/>
  {/snippet}
</TableDialog>
