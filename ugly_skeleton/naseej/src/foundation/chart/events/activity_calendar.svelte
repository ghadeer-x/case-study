<!-- @component Compare one aggregate per observed day. Empty days stay distinct from measured zeros. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import type { PlotDatum } from '../plot'

  let { data, locale, onSelect }: {
    /** A single group for each measured day. */ data: readonly PlotDatum[]
    /** The month, weekday and day number language. */ locale: 'en' | 'ar'
    /** Open the records that belong to one day. */ onSelect: (id: string) => void
  } = $props()
  const gregorian = { calendar: 'gregory', timeZone: 'UTC' }
  const month = $derived(new Intl.DateTimeFormat(locale, { ...gregorian, month: 'long', year: 'numeric' }))
  const weekday = $derived(new Intl.DateTimeFormat(locale, { ...gregorian, weekday: 'short' }))
  const date = $derived(new Intl.DateTimeFormat(locale, { ...gregorian, dateStyle: 'full' }))
  const count = $derived(new Intl.NumberFormat(locale))
  const weekdays = $derived(Array.from({ length: 7 }, (_, i) => weekday.format(Date.UTC(2024, 0, 7 + i))))
  const peak = $derived(Math.max(0, ...data.map(d => Math.abs(d.value))))
  const months = $derived.by(() => {
    const byMonth = new Map<string, Map<number, PlotDatum>>()
    for (const point of data) {
      if (!point.date) continue
      const key = point.date.slice(0, 7)
      const first = new Date(key + '-01')
      if (!Number.isFinite(first.getTime())) continue
      const days = byMonth.get(key) ?? new Map<number, PlotDatum>()
      days.set(Number(point.date.slice(-2)), point)
      byMonth.set(key, days)
    }
    return [...byMonth].sort(([a], [b]) => a.localeCompare(b)).map(([key, days]) => {
      const first = new Date(key + '-01')
      const last = new Date(first)
      last.setUTCMonth(last.getUTCMonth() + 1, 0)
      return { key, first, days, length: last.getUTCDate(), offset: first.getUTCDay() }
    })
  })
  function tint(value: number) {
    if (value === 0) return 'border-muted-foreground/60 bg-muted/30 hover:bg-muted'
    const ratio = Math.abs(value) / peak
    return ratio < .25 ? 'bg-ui-series-4/10 hover:bg-ui-series-4/20'
      : ratio < .5 ? 'bg-ui-series-4/20 hover:bg-ui-series-4/30'
      : ratio < .75 ? 'bg-ui-series-4/35 hover:bg-ui-series-4/45'
      : 'bg-ui-series-4 text-background hover:bg-ui-series-4/90 hover:text-background'
  }
</script>

<div class="grid max-h-[32rem] min-w-0 grid-cols-1 gap-6 overflow-auto">
  {#each months as page (page.key)}
    <div class="grid min-w-0 grid-cols-1 gap-2">
      <time datetime={page.key} class="text-start font-semibold">{month.format(page.first)}</time>
      <div class="grid min-w-0 grid-cols-7 gap-1 text-center text-xs tabular-nums">
        {#each weekdays as day}
          <span class="min-w-0 pb-1 wrap-anywhere text-muted-foreground">{day}</span>
        {/each}
        {#each Array(page.offset) as _}<span aria-hidden="true"></span>{/each}
        {#each Array(page.length) as _, i}
          {const point = $derived(page.days.get(i + 1))}
          {#if point}
            <ContentButton data-point={point.id} onclick={() => onSelect(point.id)}
              class={['min-h-12 w-full flex-col justify-center gap-0.5 rounded-md p-1 text-center text-xs focus-visible:ring-inset', tint(point.value)]}>
              <time datetime={point.date}>{count.format(i + 1)}</time>
              <bdi class="max-w-full font-semibold wrap-anywhere">{point.display}</bdi>
              <span class="sr-only">{date.format(new Date(point.date!))} · <bdi>{point.label}</bdi></span>
            </ContentButton>
          {:else}
            <span class="min-h-12 rounded-md bg-muted/40 py-1.5 text-muted-foreground">{count.format(i + 1)}</span>
          {/if}
        {/each}
      </div>
    </div>
  {/each}
</div>
