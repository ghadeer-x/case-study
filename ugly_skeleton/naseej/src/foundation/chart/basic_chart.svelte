<!-- @component Show one series of values, parts of a whole or a single total. -->
<script module lang="ts">
  export type ChartKind = 'bar' | 'horizontal' | 'line' | 'donut' | 'number'
  export type ChartDatum = Readonly<{ id: string; label: string; value: number; display: string }>
  const colors = [
    'fill-ui-series-4 bg-ui-series-4', 'fill-ui-series-1 bg-ui-series-1',
    'fill-ui-series-2 bg-ui-series-2', 'fill-ui-series-3 bg-ui-series-3',
    'fill-ui-series-5 bg-ui-series-5',
  ]
</script>

<script lang="ts">
  import { ContentButton } from '../button/index.js'
  import { ChartCore, PieChart, Svg } from '../../vendor/layerchart/index.js'
  import Container from '../../vendor/shadcn/components/ui/chart/chart-container.svelte'

  let {
    kind, data, label, locale, onSelect,
  }: {
    /** Use a single aggregate for number, and nonnegative shares for donut. */
    kind: ChartKind
    /** The host supplies ordered points and formats each exact value. */
    data: readonly ChartDatum[]
    /** Accessible name for this plot. */
    label: string
    /** Governs direction and axis number formatting. */
    locale: 'en' | 'ar'
    /** Open the rows that contributed to this group. */
    onSelect: (id: string) => void
  } = $props()

  const gradient = $props.id()
  let viewport = $state(0)
  const rtl = $derived(locale === 'ar')
  const horizontal = $derived(kind === 'horizontal')
  const domain = $derived.by(() => {
    const values = data.map(d => d.value)
    const min = Math.min(...values)
    const max = Math.max(...values)
    if (kind === 'line') {
      const pad = (max - min || Math.abs(max) || 1) / 5
      return [min - pad, max + pad]
    }
    if (min === 0 && max === 0) return [0, 1]
    return [Math.min(0, min), Math.max(0, max)]
  })
  const axis = $derived(new Intl.NumberFormat(locale, {
    notation: Math.max(...domain.map(Math.abs)) >= 10000 ? 'compact' : 'standard',
    maximumSignificantDigits: 4,
  }))
  let active = $state<string>()
  const selected = $derived(data.find(d => d.id === active))
  const slices = $derived(data.map((point, i) => ({
    ...point,
    props: {
      class: [colors[i % colors.length], 'cursor-pointer hover:opacity-80'],
      onpointerenter: () => active = point.id,
      onpointerleave: () => active = undefined,
    },
  })))
  function events(point: ChartDatum) {
    return {
      'aria-label': point.label + ' · ' + point.display,
      onclick: () => onSelect(point.id),
      onpointerenter: () => active = point.id,
      onpointerleave: () => active = undefined,
      onfocus: () => active = point.id,
      onblur: () => active = undefined,
      onkeydown: (event: KeyboardEvent) => { if (event.key === 'Escape') active = undefined },
    }
  }
</script>

<Container config={{ value: { label } }} role="group" aria-label={label}
  dir={rtl ? 'rtl' : 'ltr'} class="relative aspect-auto w-full min-w-0 items-center">
  {#if kind === 'number' && data[0]}
    <ContentButton {...events(data[0])} class="min-h-36 w-full flex-col justify-center gap-2 rounded-lg hover:bg-primary/5">
      <span class="text-muted-foreground text-sm">{data[0].label}</span>
      <bdi class="text-foreground text-4xl font-semibold tracking-tight tabular-nums">{data[0].display}</bdi>
    </ContentButton>
  {:else if kind === 'donut'}
    <div class="flex w-full flex-wrap items-center justify-evenly gap-4 py-3">
      <div class="size-48 shrink-0" aria-hidden="true">
        <PieChart data={slices} key="id" innerRadius={62} outerRadius={92} cornerRadius={3}
          padAngle={0.025} props={{ pie: { sort: null } }} tooltipContext={false} onArcClick={(_, { data }) => onSelect(data.id)}/>
      </div>
      <div class="grid max-h-60 w-60 max-w-full overflow-y-auto">
        {#each data as point, i (point.id)}
          <ContentButton {...events(point)} class="w-full gap-2 rounded-md px-2 py-2 text-xs hover:bg-primary/5">
            <span class={['size-2.5 shrink-0 rounded-sm', colors[i % colors.length]]}></span>
            <bdi class="truncate">{point.label}</bdi>
            <bdi class="ms-auto tabular-nums">{point.display}</bdi>
          </ContentButton>
        {/each}
      </div>
    </div>
  {:else if data.length}
    <div bind:clientWidth={viewport} class="max-h-96 w-full min-w-0 overflow-auto">
      <ChartCore data={[...data]} width={horizontal ? undefined : Math.max(viewport, 68 + data.length * 52)}
        height={horizontal ? Math.max(228, data.length * 40) : 228}
        x="value" y="value" xDomain={domain} yDomain={domain} xReverse={rtl} tooltipContext={false}
        padding={{ left: rtl ? 16 : horizontal ? 100 : 52, right: rtl ? horizontal ? 100 : 52 : 16, top: 28, bottom: 32 }}>
        {#snippet children({ context })}
          {const scale = $derived(horizontal ? context.xScale : context.yScale)}
          {const step = $derived((horizontal ? context.height : context.width) / data.length)}
          {const center = $derived((index: number) => (rtl && !horizontal ? data.length - index - 0.5 : index + 0.5) * step)}
          {const thickness = $derived(Math.min(step * 0.58, horizontal ? 24 : 56))}
          <Svg aria-hidden="true">
            {#each scale.ticks?.(horizontal && context.width < 220 ? 2 : 4) ?? [] as tick}
              {const pos = $derived(scale(tick))}
              <line x1={horizontal ? pos : 0} x2={horizontal ? pos : context.width}
                y1={horizontal ? 0 : pos} y2={horizontal ? context.height : pos} class="stroke-border" stroke-dasharray={tick === 0 ? undefined : '3 4'}/>
              <text x={horizontal ? pos : rtl ? context.width + 26 : -26} y={horizontal ? context.height + 18 : pos + 4}
                text-anchor="middle" class="fill-muted-foreground text-xs tabular-nums">{axis.format(tick)}</text>
            {/each}
            {#if kind === 'line'}
              {const points = $derived(data.map((point, i) => [center(i), scale(point.value)].join(',')).join(' '))}
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1" class="text-primary">
                  <stop stop-color="currentColor" stop-opacity="0.16"/>
                  <stop offset="100%" stop-color="currentColor" stop-opacity="0.01"/>
                </linearGradient>
              </defs>
              <polygon points="{center(0)},{context.height} {points} {center(data.length - 1)},{context.height}" fill="url(#{gradient})"/>
              <polyline {points} fill="none" class="stroke-primary" stroke-width="2.5" stroke-linejoin="round"/>
            {/if}
            {#each data as point, i (point.id)}
              {const value = $derived(scale(point.value))}
              {const mid = $derived(center(i))}
              {#if kind === 'line'}
                <circle cx={mid} cy={value} r={active === point.id ? 6 : 4.5} class="fill-primary stroke-background" stroke-width="2"/>
              {:else}
                {const from = $derived(Math.min(value, scale(0)))}
                {const length = $derived(Math.abs(value - scale(0)))}
                <rect x={horizontal ? from : mid - thickness / 2} y={horizontal ? mid - thickness / 2 : from}
                  width={horizontal ? length : thickness} height={horizontal ? thickness : length}
                  rx="4" class={active === point.id ? 'fill-primary' : 'fill-primary/80'}/>
              {/if}
              {#if !horizontal && step > point.display.length * 7 + 16}
                <text x={mid} y={value - 11} text-anchor="middle"
                  class="fill-foreground stroke-background! stroke-4 text-xs font-medium tabular-nums [paint-order:stroke]">{point.display}</text>
              {/if}
            {/each}
          </Svg>
          <!-- Align a keyboard and touch target with every mark, including zero-height bars. -->
          <div class={['absolute top-[28px] end-[16px] bottom-[32px] grid',
            horizontal ? 'start-[100px] auto-rows-fr' : 'start-[52px] auto-cols-fr grid-flow-col']}>
            {#each data as point (point.id)}
              <ContentButton {...events(point)} class="relative size-full overflow-visible rounded-md border-0 text-xs font-normal hover:bg-primary/5 focus-visible:ring-inset">
                <bdi class={['text-muted-foreground absolute truncate',
                  horizontal ? 'end-full w-24 pe-2 text-end' : 'start-0 top-full w-full px-1 pt-2 text-center']}>{point.label}</bdi>
              </ContentButton>
            {/each}
          </div>
        {/snippet}
      </ChartCore>
    </div>
  {/if}
  {#if selected && kind !== 'number'}
    <div role="tooltip" class="bg-popover text-popover-foreground pointer-events-none absolute top-0 z-10 flex max-w-full gap-3 rounded-lg border px-3 py-2 text-xs shadow-md">
      <bdi class="truncate">{selected.label}</bdi>
      <bdi class="font-semibold tabular-nums">{selected.display}</bdi>
    </div>
  {/if}
</Container>
