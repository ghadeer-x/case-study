<!-- @component Inspect observations, weighted areas and source-to-destination flows with an equivalent keyboard list. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import { ChartCore, Svg } from '../../../vendor/layerchart/index.js'
  import type { PlotDatum } from '../plot'
  import { flows, tiles } from './geometry'

  let { kind, data, locale, onSelect }: {
    kind: 'scatter' | 'treemap' | 'sankey'
    data: readonly PlotDatum[]
    locale: 'en' | 'ar'
    onSelect: (id: string) => void
  } = $props()

  const colors = [
    'fill-ui-series-4 bg-ui-series-4', 'fill-ui-series-1 bg-ui-series-1',
    'fill-ui-series-2 bg-ui-series-2', 'fill-ui-series-3 bg-ui-series-3', 'fill-ui-series-5 bg-ui-series-5',
  ]
  const palette = $derived(new Map(data.map((point,i) => [point.id, colors[i % colors.length]])))
  const numbers = $derived(new Intl.NumberFormat(locale, {maximumSignificantDigits: 4}))
  const rtl = $derived(locale === 'ar')
  const arrow = $derived(rtl ? '←' : '→')
  let width = $state(0)
  let active = $state<string>()
  const selected = $derived(data.find(point => point.id === active))
  const points = $derived(data.flatMap(d => typeof d.x === 'number' && Number.isFinite(d.x) ? [{...d, x:d.x}] : []))

  function range(values: number[]) {
    const low = Math.min(...values), high = Math.max(...values)
    const pad = (high - low || Math.abs(high) || 1) * 0.1
    return [low - pad, high + pad]
  }

  function mark(point: PlotDatum) {
    return {
      'data-mark': point.id,
      onpointerenter: () => active = point.id,
      onpointerleave: () => active = undefined,
      onclick: () => onSelect(point.id),
    }
  }
</script>

{#snippet item(point: PlotDatum)}
  <bdi class="min-w-0 truncate">{point.label}</bdi>
  {#if kind === 'sankey'}
    <span>{arrow}</span><bdi class="min-w-0 truncate">{point.series}</bdi>
  {/if}
  <span class="ms-auto inline-flex shrink-0 items-center gap-2 font-semibold tabular-nums">
    {#if kind === 'scatter' && point.x != null}
      <bdi class="font-normal">{point.xDisplay ?? numbers.format(point.x)}</bdi>
      <span class="text-muted-foreground">·</span>
    {/if}
    <bdi>{point.display}</bdi>
  </span>
{/snippet}

<div class="relative grid w-full min-w-0 grid-cols-1 gap-3">
  {#if selected}
    <div role="tooltip" class="pointer-events-none absolute top-0 start-0 z-10 flex max-w-full items-center gap-2 rounded-lg bg-popover px-3 py-2 text-popover-foreground shadow-md">
      {@render item(selected)}
    </div>
  {/if}
  <div class="max-h-96 min-w-0 overflow-auto" bind:clientWidth={width}>
    {#if kind === 'scatter' && points.length}
      <ChartCore data={points} height={238} x="x" y="value" xDomain={range(points.map(d => d.x))}
        yDomain={range(points.map(d => d.value))} xReverse={rtl} tooltipContext={false}
        padding={{ top:24, left:rtl ? 26 : 52, right:rtl ? 52 : 26, bottom:32 }}>
        {#snippet children({context})}
          <Svg aria-hidden="true">
            {#each context.xScale.ticks?.(context.width < 280 ? 3 : 6) ?? [] as tick}
              {const x = $derived(context.xScale(tick))}
              <line x1={x} x2={x} y1={0} y2={context.height} class="stroke-border" stroke-dasharray="3 4"/>
              <text x={x} y={context.height + 19} text-anchor="middle" class="fill-muted-foreground tabular-nums">{numbers.format(tick)}</text>
            {/each}
            {#each context.yScale.ticks?.(5) ?? [] as tick}
              {const y = $derived(context.yScale(tick))}
              <line x1={0} x2={context.width} y1={y} y2={y} class="stroke-border" stroke-dasharray="3 4"/>
              <text x={rtl ? context.width + 26 : -26} y={y + 4} text-anchor="middle" class="fill-muted-foreground tabular-nums">{numbers.format(tick)}</text>
            {/each}
            {#each points as point (point.id)}
              <circle {...mark(point)} cx={context.xScale(point.x)} cy={context.yScale(point.value)}
                r={active === point.id ? 9 : 6} stroke-width="2"
                class={[palette.get(point.id), 'cursor-pointer stroke-background', active && active !== point.id && 'opacity-40']}/>
            {/each}
          </Svg>
        {/snippet}
      </ChartCore>
    {:else if kind === 'treemap'}
      <svg class="w-full" width="100%" height="218" aria-hidden="true">
        {#each tiles(data, width, 218, rtl) as cell (cell.point.id)}
          <rect {...mark(cell.point)} x={cell.x} y={cell.y} width={cell.width} height={cell.height} rx="7"
            fill-opacity={active === cell.point.id ? 0.3 : 0.15}
            stroke-width="3" class={[palette.get(cell.point.id), 'cursor-pointer stroke-background']}/>
          {#if cell.width > 35 && cell.height > 20}
            <foreignObject x={cell.x} y={cell.y} width={cell.width} height={cell.height} class="pointer-events-none">
              <div class="flex h-full flex-col justify-center gap-0.5 px-2 text-center text-xs tabular-nums">
                {#if cell.height >= 42}<bdi class="truncate">{cell.point.label}</bdi>{/if}
                <bdi class="truncate font-semibold">{cell.point.display}</bdi>
              </div>
            </foreignObject>
          {/if}
        {/each}
      </svg>
    {:else if kind === 'sankey'}
      {const routed = $derived(flows(data, width, rtl))}
      <svg class="w-full" width="100%" height={routed.height} aria-hidden="true">
        {#each routed.ribbons as link (link.point.id)}
          <path {...mark(link.point)} d={link.path} fill-opacity={active === link.point.id ? 0.8 : 0.4}
            class={[palette.get(link.point.id), 'cursor-pointer']}/>
        {/each}
        {#each routed.columns as column}
          {#each column.nodes as node (node.label)}
            <rect x={column.left ? column.x - 5 : column.x} y={node.y} width="5" height={node.height} rx="2" class="fill-foreground/70"/>
            <foreignObject x={column.left ? 0 : column.x + 8} y={node.y + node.height / 2 - 10}
              width={Math.max(0, routed.margin - 8)} height={20} class="pointer-events-none">
              <div class="truncate text-center font-medium leading-5"><bdi>{node.label}</bdi></div>
            </foreignObject>
          {/each}
        {/each}
      </svg>
    {/if}
  </div>

  <!-- A visible, full-width control for every row also serves very small or coincident marks. -->
  <div class="grid max-h-52 min-w-0 grid-cols-1 overflow-y-auto">
    {#each data as point (point.id)}
      <ContentButton class={['w-full gap-2 rounded-md px-2 py-2 text-xs font-normal hover:bg-muted focus-visible:ring-inset pointer-coarse:min-h-11', active === point.id && 'bg-muted']}
        data-point-id={point.id} onpointerenter={() => active = point.id} onpointerleave={() => active = undefined}
        onfocus={() => active = point.id} onblur={() => active = undefined}
        onkeydown={event => { if (event.key === 'Escape') active = undefined }} onclick={() => onSelect(point.id)}>
        <span class={[palette.get(point.id), 'size-2.5 shrink-0 rounded-sm']}></span>
        {@render item(point)}
      </ContentButton>
    {/each}
  </div>
</div>
