<!-- @component Compare inclusive schedule intervals on a common Gregorian calendar axis. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import type { PlotDatum } from '../plot'

  let { data, locale, onSelect }: {
    /** Each item supplies a start and an inclusive end date in ISO form. */ data: readonly PlotDatum[]
    /** The axis direction and date language. */ locale: 'en' | 'ar'
    /** Select one task without changing its dates. */ onSelect: (id: string) => void
  } = $props()

  const day = 86_400_000
  const date = $derived(new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC', calendar: 'gregory' }))
  const tasks = $derived(data.flatMap(point => {
    if (!point.date || !point.end) return []
    const first = Date.parse(point.date)
    const last = Date.parse(point.end)
    return first <= last ? [{ point, first, last }] : []
  }))
  const start = $derived(Math.min(...tasks.map(t => t.first)))
  const end = $derived(Math.max(...tasks.map(t => t.last)))
  const days = $derived((end - start) / day + 1)
</script>

{#if tasks.length}
  <div class="grid max-h-96 min-w-0 grid-cols-1 overflow-auto">
    <div class="sticky top-0 z-10 flex justify-between gap-2 bg-background px-2 pb-2 text-xs font-medium text-muted-foreground tabular-nums">
      <time>{date.format(start)}</time>
      {#if end > start}<time>{date.format(end)}</time>{/if}
    </div>
    {#each tasks as {point, first, last} (point.id)}
      {const duration = $derived((last - first) / day + 1)}
      {const offset = $derived((locale === 'ar' ? end - last : first - start) / day)}
      <ContentButton data-point={point.id} onclick={() => onSelect(point.id)}
        class="grid min-h-14 w-full grid-cols-1 gap-1.5 rounded-lg p-2 text-start hover:bg-muted/50 focus-visible:ring-inset">
        <span class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <bdi class="text-sm font-medium wrap-anywhere">{point.label}</bdi>
          <span class="text-xs font-normal text-muted-foreground tabular-nums">{date.formatRange(first,last)}</span>
        </span>
        <span class="block h-3 w-full">
          <svg class="size-full" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0" y="1" width="100" height="8" class="fill-muted"/>
            <rect data-duration={duration} x={100 * offset / days} y="1" width={100 * duration / days} height="8"
              class="fill-ui-series-1 stroke-ui-series-1" vector-effect="non-scaling-stroke" stroke-width="1"/>
          </svg>
        </span>
        {#if point.detail}<bdi class="text-xs font-normal wrap-anywhere text-muted-foreground">{point.detail}</bdi>{/if}
      </ContentButton>
    {/each}
  </div>
{/if}
