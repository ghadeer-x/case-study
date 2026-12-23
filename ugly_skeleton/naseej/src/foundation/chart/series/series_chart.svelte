<!-- @component Compare effective changes, related measurements or parts of each total. Select a mark to inspect its records. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import { ChartCore, Svg } from '../../../vendor/layerchart/index.js'
  import Container from '../../../vendor/shadcn/components/ui/chart/chart-container.svelte'
  import type { PlotDatum } from '../plot'
  import { area, seriesLayout, stroke, type SeriesKind } from './series_layout'

  let { kind, data, locale, label, onSelect }: {
    /** Steps for dated changes, lines or compact trends for observations, bars or areas for parts of a total. */
    kind: SeriesKind
    /** Provide one point per category and series. ISO dates set the time axis. */
    data: readonly PlotDatum[]
    /** Localized name and unit for the collection of values. */
    label: string
    /** Language of the chart controls and direction of the horizontal axis. */
    locale: 'en' | 'ar'
    /** Open the records that contributed to the selected point. */
    onSelect: (id: string) => void
  } = $props()

  const colors = [
    'text-ui-series-4', 'text-ui-series-1', 'text-ui-series-2', 'text-ui-series-3', 'text-ui-series-5',
  ]
  const patterns = [undefined, '7 3', '2 3', '9 4 2 4', '13 3']
  const rtl = $derived(locale === 'ar')
  const bars = $derived(kind === 'stacked_bar')
  const compact = $derived(kind === 'sparkline')
  const bands = $derived(kind === 'stacked_area')
  const plot = $derived(seriesLayout(data, kind))
  const axis = $derived(new Intl.NumberFormat(locale, {
    notation: Math.max(...plot.domain.map(Math.abs)) >= 10000 ? 'compact' : 'standard',
    maximumSignificantDigits: 4,
  }))
  let viewport = $state(0)
  let active = $state<string>()
  const selected = $derived(plot.marks.find(m => m.point.id === active)?.point)
  function target(point: PlotDatum) {
    return {
      'aria-label': [point.series, point.label, point.display, point.detail].filter(Boolean).join(' · '),
      'data-point-id': point.id,
      onclick: () => onSelect(point.id),
      onpointerenter: () => active = point.id,
      onpointerleave: () => active = undefined,
      onfocus: () => active = point.id,
      onblur: () => active = undefined,
      onkeydown: (event: KeyboardEvent) => { if (event.key === 'Escape') active = undefined },
    }
  }
</script>

<Container config={{ value: { label } }} role="group" aria-label={label} data-series-chart={kind}
  dir={rtl ? 'rtl' : 'ltr'} class="relative aspect-auto w-full min-w-0 flex-col gap-2">
  {#if plot.marks.length}
    {#if !compact && plot.names.some(Boolean)}
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {#each plot.names as name, i (name)}
          <span class="inline-flex min-w-0 items-center gap-1.5">
            <svg width="22" height="12" class={['shrink-0', colors[i % colors.length]]} aria-hidden="true">
              {#if bars || bands}
                <rect width="12" height="12" x="5" rx="2" class="fill-current"/>
              {:else}
                <path d="M0,6H22" stroke-width="2.5" stroke-dasharray={patterns[i % patterns.length]} class="stroke-current"/>
              {/if}
            </svg>
            <bdi class="wrap-anywhere">{name}</bdi>
            {#if bars && plot.columns.length === 1}
              <bdi class="font-medium tabular-nums">{plot.lines[i][0]?.point.display}</bdi>
            {/if}
          </span>
        {/each}
      </div>
    {/if}
    <div bind:clientWidth={viewport} class="min-w-0 overflow-x-auto">
      <ChartCore data={[...data]} width={Math.max(viewport, compact ? 48 : 64 + plot.columns.length * 50)} height={compact ? 60 : 262}
        x="value" y="value" xDomain={plot.domain} yDomain={plot.domain} tooltipContext={false}
        padding={compact ? { left: 1, right: 1, top: 8, bottom: 8 } : { left: rtl ? 12 : 52, right: rtl ? 52 : 12, top: 26, bottom: 52 }}>
        {#snippet children({ context })}
          {const y = $derived(context.yScale)}
          {const x = $derived((index: number) => plot.position(index, context.width, rtl))}
          {const slot = $derived(context.width / plot.columns.length)}
          {const thickness = $derived(Math.min(92, slot * 0.6))}
          <Svg role="presentation" pointerEvents={true}>
            <g aria-hidden="true">
              {#each compact ? [] : y.ticks?.(4) ?? [] as tick}
                <line y1={y(tick)} y2={y(tick)} x2={context.width} class="stroke-border" stroke-dasharray={tick === 0 ? undefined : '3 4'}/>
                <text x={rtl ? context.width + 26 : -26} y={y(tick) + 4} text-anchor="middle"
                  class="fill-muted-foreground text-xs tabular-nums">{axis.format(tick)}</text>
              {/each}
              {#each compact ? [] : plot.columns as column, index}
                {const width = $derived(Math.min(plot.spacing(index, context.width), 112))}
                {#if width >= 32}
                  <foreignObject x={x(index) - width / 2} y={context.height + 8} {width} height={44}>
                    <div class="line-clamp-3 px-0.5 text-center text-xs leading-3.5 text-balance wrap-anywhere text-muted-foreground" dir="auto">{column.label}</div>
                  </foreignObject>
                {/if}
              {/each}
              {#if !bars}
                {#each plot.lines as line, i}
                  {#if bands}
                    <path data-area={plot.names[i]} d={area(line, x, y)} class={['fill-current opacity-40', colors[i % colors.length]]}/>
                  {/if}
                  <path data-stroke={plot.names[i]} d={stroke(line, x, y, kind === 'step')} class={['fill-none stroke-current', colors[i % colors.length]]}
                    stroke-dasharray={bands ? undefined : patterns[i % patterns.length]} stroke-width={compact ? 1.75 : 2.5} stroke-linejoin="round"/>
                {/each}
              {/if}
              {#each plot.marks as mark (mark.point.id)}
                {const center = $derived(x(mark.index))}
                {const end = $derived(y(mark.end))}
                {const focused = $derived(active === mark.point.id)}
                <g class={colors[mark.series % colors.length]}>
                  {#if bars}
                    <rect data-mark={mark.point.id} x={center - thickness / 2} y={Math.min(end, y(mark.start))}
                      width={thickness} height={Math.max(1, Math.abs(end - y(mark.start)))}
                      class={['fill-current stroke-background', !focused && 'opacity-90']}/>
                  {:else}
                    <circle data-mark={mark.point.id} cx={center} cy={end} r={focused ? 6 : compact ? 2.5 : 4.5}
                      class="fill-current stroke-background" stroke-width={compact ? 1 : 2}/>
                    {#if !compact && plot.names.length === 1 && plot.spacing(mark.index, context.width) > mark.point.display.length * 7 + 10}
                      {const previous = $derived(plot.columns[mark.index - 1]?.points.get(plot.names[0]))}
                      {const decrease = $derived(kind === 'step' && previous && previous.value > mark.point.value)}
                      <text x={center} y={end + (decrease ? 21 : -13)} text-anchor="middle" class="fill-foreground stroke-background! stroke-4 text-xs font-medium tabular-nums [paint-order:stroke]">{mark.point.display}</text>
                    {/if}
                  {/if}
                </g>
              {/each}
            </g>
            {#each plot.marks as mark (mark.point.id)}
              {const width = $derived(bars ? thickness : Math.min(plot.spacing(mark.index, context.width), compact ? 28 : 36))}
              {const height = $derived(bars || bands ? Math.max(20, Math.abs(y(mark.end) - y(mark.start))) : compact ? 28 : 36)}
              {const middle = $derived(bars || bands ? (y(mark.end) + y(mark.start)) / 2 : y(mark.end))}
              <foreignObject x={x(mark.index) - width / 2} y={middle - height / 2} {width} {height}>
                <ContentButton {...target(mark.point)} class="block size-full rounded-md hover:bg-primary/5 focus-visible:ring-inset">
                  <span class="sr-only">{mark.point.display}</span>
                </ContentButton>
              </foreignObject>
            {/each}
          </Svg>
        {/snippet}
      </ChartCore>
    </div>
    {#if selected}
      <div role="tooltip" class="pointer-events-none absolute start-0 top-0 z-10 flex max-w-full flex-wrap items-center gap-x-2 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
        {#if selected.series}<bdi class="font-medium">{selected.series}</bdi>{/if}
        <bdi>{selected.label}</bdi><bdi class="font-semibold tabular-nums">{selected.display}</bdi>
        {#if selected.detail}<bdi class="wrap-anywhere text-muted-foreground">{selected.detail}</bdi>{/if}
      </div>
    {/if}
  {/if}
</Container>
