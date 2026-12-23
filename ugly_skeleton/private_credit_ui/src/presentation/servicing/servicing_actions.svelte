<!-- @component Request authorized loan servicing actions and save all lenders in a single allocation. -->
<script lang="ts">
  import { tick, untrack } from 'svelte'
  import type { ActionField, ActionSpec, Descriptor, Locale, OntologyReader, Row, WorkClient } from '@a27/ontology-sdk'
  import type { AllocateCommitments } from '../../application/ports/outbound/commands'
  import { ServicingActionsController, ServicingReceipt } from './servicing_actions.controller.svelte'
  import { PrimaryButton, QuaternaryButton } from '@a27/naseej/foundation/button/index'
  import { Select } from '@a27/naseej/foundation/select/index.js'
  import { DateField } from '@a27/naseej/foundation/calendar/index.js'
  import { Input } from '@a27/naseej/foundation/text_field/index'
  import { PlusIcon } from '@a27/naseej/foundation/icon/index'
  import { BlockedActions } from '@a27/naseej/foundation/notice/index.js'
  import { getTextDirection } from '../../paraglide/runtime.js'
  import { isolate, displayFormat } from '@a27/naseej/foundation/format/index.js'
  import * as m from '../../paraglide/messages.js'

  let { table, client, query, batch, locale, revision, receipt }: {
    /** Table for the authorized application block. */ table: Descriptor
    /** Discover and run operations for the active user. */ client: WorkClient
    /** Read one page of records eligible for selection. */ query: OntologyReader['query']
    /** Create every lender commitment together or reject the full allocation. */ batch: AllocateCommitments
    /** Language of the table and action forms. */ locale: Locale
    /** Current authorization and catalog revision. */ revision: string
    /** Session-owned confirmation for tables that remount after a save. */ receipt?: ServicingReceipt
  } = $props()

  const id = $props.id()
  const options = $derived({ locale })
  const fmt = $derived(displayFormat(locale))
  const numbers = $derived({ format: (n: number) => fmt.number(n) })
  const dates = $derived({ format: (d: Date | number | string) => fmt.plainDate(typeof d === 'string' ? d : new Date(d).toISOString().slice(0, 10)) })
  const installationId = $derived(table.installationId)
  const objectTypeId = $derived(table.actionTarget?.objectTypeId)
  const tableId = $derived(table.id)
  const rows = $derived(table.actionTarget?.rows ?? false)
  const feedback = $derived.by(() => {
    void client
    return receipt ?? new ServicingReceipt()
  })
  const c = $derived(objectTypeId ? new ServicingActionsController(client, batch,
    { installationId, objectTypeId }, query, revision, tableId, rows, feedback) : undefined)
  const issue = {
    denied: m.private_credit__servicing__denied, invalid: m.private_credit__servicing__invalid, stale: m.private_credit__servicing__stale,
    unavailable: m.private_credit__servicing__unavailable, unsupported: m.private_credit__servicing__unsupported,
  }
  let root = $state<HTMLDivElement>()
  let opener: string

  function label(record: Row) {
    return table.columns.flatMap(column => {
      const value = record.cells[column.id]
      if (typeof value !== 'string' || !value || value === record.id) return []
      const text = column.kind === 'date' && Number.isFinite(Date.parse(value)) ? dates.format(Date.parse(value)) : value
      return [isolate(text)]
    }).join(' · ')
  }

  $effect(() => {
    const controller = c
    return () => controller?.dispose()
  })
  $effect(() => {
    const controller = c
    const language = locale
    untrack(() => void controller?.load(language))
  })

  async function focusOpener() {
    await tick()
    const controls = Array.from(root?.querySelectorAll<HTMLButtonElement>('button[data-action]') ?? [])
    const target = controls.find(button => button.dataset.action === opener)
      ?? root?.querySelector<HTMLElement>('[role=combobox]') ?? root?.querySelector('button') ?? root
    target?.focus()
  }
  async function begin(action: ActionSpec) {
    opener = action.id
    c?.begin(action)
    if (!action.fields.length) return save()
    await tick()
    root?.querySelector<HTMLLabelElement>('form label[for]')?.control?.focus()
  }
  async function save() {
    const controller = c
    await controller?.save()
    if (c === controller && !controller?.form) await focusOpener()
  }
  function cancel() {
    c?.cancel()
    void focusOpener()
  }
  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape' && !event.isComposing && !c?.saving) {
      event.stopPropagation()
      cancel()
    }
  }
  async function editLenders(remove?: number) {
    if (!c || c.saving) return
    if (remove === undefined) c.addLender()
    else c.lenders.splice(remove, 1)
    await tick()
    const controls = root?.querySelectorAll<HTMLElement>('fieldset [data-name=commitment_lender]')
    if (controls?.length) controls[Math.min(remove ?? controls.length, controls.length - 1)].focus()
  }
</script>

{#snippet control(field: ActionField, values: Record<string, string>, suffix = '')}
  {const fieldId = $derived(id + '-' + field.name + suffix)}
  <div class="grid min-w-0 gap-1">
    <label for={fieldId} class="font-medium"><bdi>{field.label}</bdi></label>
    {#if field.options}
      <Select id={fieldId} name={field.name} required={field.required} disabled={c?.saving} onkeydown={escape}
        bind:value={values[field.name]} class="w-full" items={[
          { value: '', label: m.private_credit__servicing__choose({}, options) },
          ...field.options.map(option => ({ value: option.id, label: option.label })),
        ]}/>
    {:else if field.kind === 'date'}
      <DateField id={fieldId} name={field.name} {locale} required={field.required} disabled={c?.saving}
        onkeydown={escape} bind:value={values[field.name]}/>
    {:else}
      <Input id={fieldId} name={field.name} required={field.required} disabled={c?.saving} onkeydown={escape}
        type="text" dir={field.name === 'title' ? 'auto' : 'ltr'}
        inputmode={field.name === 'amount' ? 'decimal' : undefined} bind:value={values[field.name]}
        class="h-10 rounded-lg bg-background pointer-coarse:h-11"/>
    {/if}
  </div>
{/snippet}

{#if c}
  <div bind:this={root} data-region="servicing-actions" lang={locale} dir={getTextDirection(locale)} tabindex="-1"
    class="@container min-w-0 text-start text-sm text-foreground rtl:text-base">
    {#if c.form && c.form.fields.length}
      <form aria-label={c.form.label} class="mb-3 grid min-w-0 gap-3 rounded-xl border border-border bg-muted/20 p-3"
        onsubmit={event => { event.preventDefault(); void save() }}>
        <h3 class="font-semibold"><bdi>{c.form.label}</bdi></h3>
        <div class="grid min-w-0 gap-3 @min-[30rem]:grid-cols-2">
          {#each c.shared as field (field.name)}
            {@render control(field, c.inputs)}
          {/each}
        </div>
        {#if c.allocation}
          {#each c.lenders as lender, index (lender)}
            <fieldset class="grid min-w-0 items-end gap-2 border-t border-border pt-1 @min-[30rem]:grid-cols-[1fr_1fr_auto]">
              <legend class="pe-2 font-medium text-muted-foreground">{m.private_credit__servicing__lender({ number: numbers.format(index + 1) }, options)}</legend>
              {#each c.repeated as field (field.name)}
                {@render control(field, lender, '-' + index)}
              {/each}
              {#if c.lenders.length > 1}
                <QuaternaryButton type="button" label={m.private_credit__servicing__removeLender({}, options)} onkeydown={escape}
                  state={c.saving ? 'disabled' : 'active'} onclick={() => { void editLenders(index) }}/>
              {/if}
            </fieldset>
          {/each}
          <QuaternaryButton type="button" label={m.private_credit__servicing__addLender({}, options)}
            icon={PlusIcon} showLabel class="justify-self-start" state={c.saving ? 'disabled' : 'active'}
            onkeydown={escape} onclick={() => { void editLenders() }}/>
        {/if}
        <div class="flex flex-wrap justify-end gap-2">
          <QuaternaryButton type="button" label={m.private_credit__servicing__cancel({}, options)}
            state={c.saving ? 'disabled' : 'active'} onkeydown={escape} onclick={cancel}/>
          <PrimaryButton type="submit" label={m.private_credit__servicing__save({}, options)} onkeydown={escape}
            loadingAnnouncement={m.private_credit__servicing__saving({}, options)} state={c.saving ? 'loading' : c.loading ? 'disabled' : 'active'}/>
        </div>
      </form>
    {:else}
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        {#each c.create as action (action.id)}
          <QuaternaryButton label={action.label} data-action={action.id} icon={PlusIcon} showLabel
            state={c.saving || c.loading ? 'disabled' : 'active'} onclick={() => { void begin(action) }}/>
        {/each}
        {#if c.page && (c.page.rows.length || c.previous)}
          <Select name="record" aria-label={m.private_credit__servicing__record({}, options)}
            disabled={c.loading || c.saving} value={c.selected} onValueChange={value => { void c?.select(value) }}
            items={[
              { value: '', label: m.private_credit__servicing__record({}, options) },
              ...c.page.rows.map(row => ({ value: row.id, label: label(row) })),
            ]}/>
          {#if c.previous}
            <QuaternaryButton label={m.private_credit__servicing__previous({}, options)} state={c.saving || c.loading ? 'disabled' : 'active'}
              onclick={() => { void c?.move(false) }}/>
          {/if}
          {#if c.page.cursor}
            <QuaternaryButton label={m.private_credit__servicing__next({}, options)} state={c.saving || c.loading ? 'disabled' : 'active'}
              onclick={() => { void c?.move(true) }}/>
          {/if}
        {/if}
        {#each c.actions as action (action.id)}
          <QuaternaryButton label={action.label} data-action={action.id} state={c.saving || c.loading ? 'disabled' : 'active'}
            onclick={() => { void begin(action) }}/>
        {/each}
        {#if c.loading}<span role="status">{m.private_credit__servicing__loading({}, options)}</span>
        {:else if c.saved}<span role="status">{m.private_credit__servicing__saved({}, options)}</span>
        {:else if c.selected && !c.actions.length && !c.blocked.length}<span role="status">{m.private_credit__servicing__readOnly({}, options)}</span>
        {:else if c.error && !c.page && !c.create.length}
          <QuaternaryButton label={m.private_credit__servicing__refresh({}, options)} onclick={() => { void c?.load() }}/>
        {/if}
      </div>
      {#if !c.loading}<BlockedActions actions={c.blocked} heading={m.private_credit__servicing__blocked({}, options)} {locale}/>{/if}
    {/if}
    {#if c.error}
      <div role="alert" class="py-1 text-destructive">
        {#each c.reasons ?? [] as reason (reason.key)}<p>{reason.label[locale]}</p>
        {:else}<p>{issue[c.error]({}, options)}</p>{/each}
      </div>
    {/if}
  </div>
{/if}
