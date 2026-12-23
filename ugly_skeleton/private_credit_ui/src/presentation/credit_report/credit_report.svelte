<!-- @component Choose a reporting date and explicitly capture an authorized borrower limit. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Descriptor, Locale, OntologyReader, Row } from '@a27/ontology-sdk'
  import type { CreditReportController } from './credit_report.controller.svelte'
  import { Select } from '@a27/naseej/foundation/select/index.js'
  import { DateField } from '@a27/naseej/foundation/calendar/index.js'
  import { PrimaryButton } from '@a27/naseej/foundation/button/index.js'
  import { isolate } from '@a27/naseej/foundation/format/index.js'
  import * as m from '../../paraglide/messages.js'

  let { table, revision, query, locale, controller, children }: {
    /** Current permitted report. */ table: Descriptor
    /** Session-local catalog revision. */ revision: string
    /** Scoped reader shared by the embedded view and limit picker. */ query: OntologyReader['query']
    /** Display language. */ locale: Locale
    /** Reporting date and authorized command for this session. */ controller: CreditReportController
    /** The caller owns table rendering. */ children: Snippet<[OntologyReader['query']]>
  } = $props()
  const mandateId = $props.id()
  const options = $derived({ locale })
  const asOf = $derived(controller.asOf)
  const dated = $derived.by(() => {
    const date = asOf
    const read = query
    const run: OntologyReader['query'] = input => read({ ...input, asOf: date })
    return run
  })
  let limits = $state.raw<Row[]>([])
  const mandates = $derived(limits.map(row => ({
    value: row.id,
    label: table.columns.map(column => row.cells[column.id]).filter(Boolean).map(value => isolate(String(value))).join(' · '),
  })))
  let borrowerLimit = $state('')
  const receipt = $derived(controller.receipt)
  const canCapture = $derived(table.capture === 'credit_risk.exposure_check.measure_exposure')
  const current = $derived(receipt?.installationId === table.installationId && receipt.borrowerLimitId === borrowerLimit && receipt.date === asOf)
  $effect(() => {
    if (!canCapture) return
    const input = { tableId:table.id, revision, locale, limit:200 }
    const read = query
    let active = true
    async function load() {
      const rows: Row[] = []
      let cursor: string | undefined
      do {
        const result = await read({ ...input, cursor })
        if (!active || !result.ok) return
        rows.push(...result.value.rows)
        cursor = result.value.cursor
      } while (cursor)
      limits = rows
      borrowerLimit = rows.find(row => row.id === controller.receipt?.borrowerLimitId)?.id ?? rows[0]?.id ?? ''
    }
    void load()
    return () => { active = false; limits = []; borrowerLimit = '' }
  })
</script>

<div class="mb-3 flex flex-wrap items-end gap-3 text-sm">
  {#if canCapture && limits.length}
    <div class="grid min-w-0 gap-1 text-page-secondary">
      <label for={mandateId}>{m.private_credit__report__mandate({}, options)}</label>
      <Select id={mandateId} class="w-full" bind:value={borrowerLimit} disabled={controller.busy} items={mandates}/>
    </div>
  {/if}
  <DateField {locale} label={m.private_credit__report__asOf({}, options)} class="text-page-secondary"
    bind:value={controller.asOf} disabled={controller.busy}/>
  {#if canCapture && borrowerLimit}
    <PrimaryButton label={m.private_credit__report__save({}, options)}
      state={controller.busy ? 'loading' : asOf ? 'active' : 'disabled'}
      loadingAnnouncement={m.private_credit__report__saving({}, options)}
      onclick={() => controller.save(table.installationId, borrowerLimit)}/>
    {#if current}
      <p role="status" class="basis-full text-page-secondary">
        {receipt?.ok ? m.private_credit__report__saved({}, options) : m.private_credit__report__failed({}, options)}
      </p>
    {/if}
  {/if}
</div>
{#if !asOf}
  <p role="status" class="text-sm text-page-secondary">{m.private_credit__report__dateRequired({}, options)}</p>
{:else}
  {@render children(table.asOf ? dated : query)}
{/if}
