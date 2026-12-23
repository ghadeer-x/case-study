<!-- @component Private Credit application section combining servicing actions and dated report controls. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Catalog, Descriptor, Locale, OntologyReader, WorkClient } from '@a27/ontology-sdk'
  import type { BatchRequest, BatchResult } from '@a27/workbench-sdk'
  import CreditReport from '../presentation/credit_report/credit_report.svelte'
  import type { CreditReportController } from '../presentation/credit_report/credit_report.controller.svelte'
  import ServicingActions from '../presentation/servicing/servicing_actions.svelte'
  import type { ServicingReceipt } from '../presentation/servicing/servicing_actions.controller.svelte'

  let { table, catalog, query, locale, reports, receipt, work, batch, defaultTable }: {
    table?: Descriptor
    catalog: Catalog
    query: OntologyReader['query']
    locale: Locale
    reports: CreditReportController
    receipt: ServicingReceipt
    work: WorkClient
    batch: (request: BatchRequest) => Promise<BatchResult>
    defaultTable?: Snippet<[query?: OntologyReader['query']]>
  } = $props()
</script>

{#if table}
  {#if table.actionTarget}
    <ServicingActions {table} {receipt} client={work} {query} {locale} {batch} revision={catalog.revision}/>
  {/if}
  {#if table.asOf || table.capture}
    <CreditReport controller={reports} {table} revision={catalog.revision} {query} {locale}>
      {#snippet children(read)}
        {@render defaultTable?.(read)}
      {/snippet}
    </CreditReport>
  {:else}
    {@render defaultTable?.()}
  {/if}
{/if}
