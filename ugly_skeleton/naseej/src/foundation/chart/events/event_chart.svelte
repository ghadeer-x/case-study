<!-- @component Show effective terms, numeric intervals, evidence, metrics or schedules. A selection opens one supplied record group. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import Container from '../../../vendor/shadcn/components/ui/chart/chart-container.svelte'
  import type { PlotDatum } from '../plot'
  import EvidenceMatrix from './evidence_matrix.svelte'
  import IntervalBands from './interval_bands.svelte'
  import TermTimeline from './term_timeline.svelte'
  import ActivityCalendar from './activity_calendar.svelte'
  import GanttChart from './gantt_chart.svelte'

  let { kind, data, label, locale, onSelect, probe }: {
    /** The view to show for this source. */
    kind: 'timeline' | 'range' | 'heatmap' | 'kpi' | 'calendar' | 'gantt'
    /** Localized labels and values, one stable ID per selectable mark. */
    data: readonly PlotDatum[]
    /** Accessible chart name with the measure and units, if applicable. */
    label: string
    /** The active reading direction and date and number formats. */
    locale: 'en' | 'ar'
    /** Request the exact rows behind a selected mark. */
    onSelect: (id: string) => void
    /** An optional value to locate among lower-inclusive, upper-exclusive bands. */
    probe?: number
  } = $props()
</script>

<Container config={{value: {label}}} role="group" aria-label={label} data-event-chart={kind}
  dir={locale === 'ar' ? 'rtl' : 'ltr'} class="grid aspect-auto w-full min-w-0 grid-cols-1 text-sm text-foreground">
  {#if data.length}
    {#if kind === 'timeline'}
      <TermTimeline {data} {locale} {onSelect}/>
    {:else if kind === 'range'}
      <IntervalBands {data} {locale} {onSelect} {probe}/>
    {:else if kind === 'heatmap'}
      <EvidenceMatrix {data} {label} {onSelect}/>
    {:else if kind === 'calendar'}
      <ActivityCalendar {data} {locale} {onSelect}/>
    {:else if kind === 'gantt'}
      <GanttChart {data} {locale} {onSelect}/>
    {:else if kind === 'kpi'}
      <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
        {#each data as point (point.id)}
          <ContentButton data-point={point.id} onclick={() => onSelect(point.id)}
            class="flex w-full flex-col items-start justify-between gap-2 rounded-xl border border-border bg-card p-4 text-card-foreground hover:border-primary/50 hover:bg-primary/5">
            <bdi class="max-w-full text-xs font-medium wrap-anywhere text-muted-foreground rtl:text-sm">{point.label}</bdi>
            <bdi class="max-w-full text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums rtl:tracking-normal">{point.display}</bdi>
            {#if point.detail}<bdi class="max-w-full text-xs font-normal wrap-anywhere text-muted-foreground">{point.detail}</bdi>{/if}
          </ContentButton>
        {/each}
      </div>
    {/if}
  {/if}
</Container>
