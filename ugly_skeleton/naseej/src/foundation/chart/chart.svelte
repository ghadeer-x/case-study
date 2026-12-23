<!-- @component A selectable chart of formatted observations. The caller retains the source records behind each ID. -->
<script module lang="ts">
  import type { ComponentProps } from 'svelte'
  import BasicChart from './basic_chart.svelte'
  import SeriesChart from './series/series_chart.svelte'
  import EventChart from './events/event_chart.svelte'
  import ComparisonChart from './comparisons/comparison_chart.svelte'
  import type { PlotDatum } from './plot'

  export type ChartDatum = PlotDatum
  export type ChartKind = ComponentProps<typeof BasicChart>['kind'] | ComponentProps<typeof SeriesChart>['kind']
    | ComponentProps<typeof EventChart>['kind'] | ComponentProps<typeof ComparisonChart>['kind']
</script>

<script lang="ts">
  let { kind, probe, ...props }: {
    /** The visualization for the supplied measurements. */
    kind: ChartKind
    /** A stable ID, localized label and formatted value per mark. Series share a category. */
    data: readonly ChartDatum[]
    /** Accessible title including the unit. */
    label: string
    /** Sets language, text direction and number formatting. */
    locale: 'en' | 'ar'
    /** Return the selected group ID for drill-down. */
    onSelect: (id: string) => void
    /** Optional number to test in lower-inclusive, upper-exclusive intervals. */
    probe?: number
  } = $props()
</script>

{#if kind === 'step' || kind === 'stacked_bar' || kind === 'multi_line' || kind === 'sparkline' || kind === 'stacked_area'}
  <SeriesChart {kind} {...props}/>
{:else if kind === 'timeline' || kind === 'range' || kind === 'heatmap' || kind === 'kpi' || kind === 'calendar' || kind === 'gantt'}
  <EventChart {kind} {probe} {...props}/>
{:else if kind === 'waterfall' || kind === 'bullet' || kind === 'dumbbell' || kind === 'scatter' || kind === 'histogram' || kind === 'treemap' || kind === 'sankey'}
  <ComparisonChart {kind} {...props}/>
{:else}
  <BasicChart {kind} {...props}/>
{/if}
