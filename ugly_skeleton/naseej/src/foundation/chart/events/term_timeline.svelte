<!-- @component List only dated observations in chronological order with their original references. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import type { PlotDatum } from '../plot'

  let { data, locale, onSelect }: {
    /** Events with an ISO day and a formatted value. */ data: readonly PlotDatum[]
    /** The active language. */ locale: 'en' | 'ar'
    /** Select a specific observation even when values repeat. */ onSelect: (id: string) => void
  } = $props()
  const date = $derived(new Intl.DateTimeFormat(locale, { dateStyle: 'medium', calendar: 'gregory', timeZone: 'UTC' }))
  const entries = $derived(data.filter(p => p.date && Number.isFinite(Date.parse(p.date)))
    .sort((a, b) => a.date!.localeCompare(b.date!)))
</script>

<ol class="m-0 grid max-h-96 min-w-0 list-none overflow-auto p-0">
  {#each entries as point (point.id)}
    {const day = $derived(date.format(new Date(point.date!)))}
    <li class="relative m-0 min-w-0 ps-6 before:absolute before:inset-y-0 before:start-2 before:border-s before:border-border first:before:top-6 last:before:bottom-[calc(100%-1.5rem)]">
      <span aria-hidden="true" class="absolute start-[3px] top-[19px] size-[11px] rounded-full border-2 border-background bg-ui-series-4 ring-1 ring-ui-series-4/30"></span>
      <ContentButton data-point={point.id} onclick={() => onSelect(point.id)}
        class="grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 rounded-lg px-2.5 py-3 text-start hover:bg-muted focus-visible:ring-inset">
        <time datetime={point.date} class="text-sm font-semibold tabular-nums">{day}</time>
        <bdi class="max-w-32 rounded-md bg-primary/10 px-2 py-0.5 text-sm font-semibold wrap-anywhere text-foreground tabular-nums">{point.display}</bdi>
        {#if point.label !== day && point.label !== point.date}
          <bdi class="col-span-2 text-xs wrap-anywhere rtl:text-sm">{point.label}</bdi>
        {/if}
        {#if point.detail}
          <bdi class="col-span-2 text-xs font-normal wrap-anywhere text-muted-foreground rtl:text-sm">{point.detail}</bdi>
        {/if}
      </ContentButton>
    </li>
  {/each}
</ol>
