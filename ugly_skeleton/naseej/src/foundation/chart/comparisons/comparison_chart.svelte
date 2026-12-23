<!-- @component Compare measurements and follow an individual change, observation, allocation or transfer back to its records. -->
<script lang="ts">
  import Container from '../../../vendor/shadcn/components/ui/chart/chart-container.svelte'
  import type { PlotDatum } from '../plot'
  import Columns from './columns.svelte'
  import PairedValues from './paired_values.svelte'
  import Distribution from './distribution.svelte'

  let { data, label, kind, locale, onSelect }: {
    /** A signed opening amount and changes, paired values, coordinates, pre-binned counts or weighted parts. */
    kind: 'waterfall' | 'bullet' | 'dumbbell' | 'scatter' | 'histogram' | 'treemap' | 'sankey'
    /** Ordered, formatted observations with unique selection IDs. Sankey flows use label as source and series as destination. */
    data: readonly PlotDatum[]
    /** Accessible title including the units of the measurements. */
    label: string
    /** Active language and reading direction. */
    locale: 'en' | 'ar'
    /** Show the source rows for the selected observation. */
    onSelect: (id: string) => void
  } = $props()
</script>

<Container config={{ value: { label } }} role="group" aria-label={label}
  dir={locale === 'ar' ? 'rtl' : 'ltr'} class="relative aspect-auto w-full min-w-0 items-center">
  {#if data.length}
    {#if kind === 'waterfall' || kind === 'histogram'}
      <Columns {kind} {data} {locale} {onSelect}/>
    {:else if kind === 'bullet' || kind === 'dumbbell'}
      <PairedValues {kind} {data} {locale} {onSelect}/>
    {:else}
      <Distribution {kind} {data} {locale} {onSelect}/>
    {/if}
  {/if}
</Container>
