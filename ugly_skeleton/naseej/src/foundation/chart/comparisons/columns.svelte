<!-- @component One button per interval or change, including intervals with no observations. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import { ChartCore, Svg } from '../../../vendor/layerchart/index.js'
  import type { PlotDatum } from '../plot'

  let { kind, data, locale, onSelect }: {
    kind: 'waterfall' | 'histogram'
    data: readonly PlotDatum[]
    locale: 'en' | 'ar'
    onSelect: (id: string) => void
  } = $props()

  let viewport = $state(0)
  let active = $state<string>()
  const rtl = $derived(locale === 'ar')
  const cumulative = $derived(kind === 'waterfall')
  const columns = $derived.by(() => {
    let end = 0
    return data.map(point => {
      const start = cumulative ? end : 0
      end = start + point.value
      return { ...point, start, end }
    })
  })
  const domain = $derived.by(() => {
    const ends = columns.map(d => d.end)
    const low = Math.min(0, ...ends), high = Math.max(0, ...ends)
    return [low, low === high ? 1 : high]
  })
  const ticks = $derived(new Intl.NumberFormat(locale, { notation:'compact', maximumSignificantDigits: 4 }))
  const amount = $derived(new Intl.NumberFormat(locale, { maximumSignificantDigits: 12 }))
  const selected = $derived(columns.find(d => d.id === active))
</script>

<div class="relative grid w-full min-w-0 grid-cols-1">
  {#if selected}
    <div role="tooltip" class="pointer-events-none absolute start-1 top-0 z-10 flex max-w-full items-center gap-3 rounded-lg bg-popover px-3 py-2 text-popover-foreground shadow-md">
      <bdi class="truncate">{selected.label}</bdi>
      <bdi class="font-semibold tabular-nums">{selected.display}</bdi>
      {#if cumulative}<bdi dir="ltr">Σ {amount.format(selected.end)}</bdi>{/if}
    </div>
  {:else if cumulative}
    <bdi class="pointer-events-none absolute end-2 top-0 font-semibold tabular-nums" dir="ltr">Σ {amount.format(columns[columns.length - 1].end)}</bdi>
  {/if}
  <div bind:clientWidth={viewport} class="min-w-0 overflow-x-auto">
    <ChartCore data={columns} width={Math.max(viewport, 68 + data.length * (cumulative ? 58 : 46))} height={254}
      x="value" y="end" yDomain={domain} tooltipContext={false}
      padding={{ left: rtl ? 12 : 56, right: rtl ? 56 : 12, top: 42, bottom: 46 }}>
      {#snippet children({context})}
        {const scale = $derived(context.yScale)}
        {const step = $derived(context.width / data.length)}
        {const width = $derived(cumulative ? Math.min(64, step * 0.6) : step - 2)}
        {const position = $derived((i:number) => step * (rtl ? data.length - i - 0.5 : i + 0.5))}
        <Svg aria-hidden="true">
          {#each scale.ticks?.(4) ?? [] as tick}
            {#if cumulative || Number.isInteger(tick)}
              <line x1="0" x2={context.width} y1={scale(tick)} y2={scale(tick)} class="stroke-border" stroke-dasharray={tick === 0 ? undefined : '3 4'}/>
              <text x={rtl ? context.width + 28 : -28} y={scale(tick) + 4} text-anchor="middle" class="fill-muted-foreground text-xs tabular-nums">{ticks.format(tick)}</text>
            {/if}
          {/each}
          {#each columns as bar, i (bar.id)}
            {const x = $derived(position(i))}
            {const y = $derived(scale(bar.end))}
            {const baseline = $derived(scale(bar.start))}
            {#if cumulative && i}
              <line x1={position(i - 1) + (rtl ? -1 : 1) * width / 2} x2={x + (rtl ? 1 : -1) * width / 2}
                y1={baseline} y2={baseline} class="stroke-muted-foreground" stroke-dasharray="3 2"/>
            {/if}
            <rect data-mark={bar.id} x={x - width / 2} width={width} y={Math.min(y,baseline)} height={Math.abs(y - baseline)} rx="3"
              class={[bar.value < 0 ? 'fill-ui-series-1' : cumulative && i ? 'fill-ui-series-4' : 'fill-primary', active && active !== bar.id && 'opacity-50']}/>
            {#if step > bar.display.length * 7 + 8}
              <text x={x} y={bar.value < 0 ? y + 15 : y - 8} text-anchor="middle"
                class="fill-foreground stroke-background! stroke-4 font-medium tabular-nums [paint-order:stroke]">{bar.display}</text>
            {/if}
          {/each}
        </Svg>
        <div class="absolute start-[56px] end-[12px] top-[42px] bottom-[46px] grid auto-cols-fr grid-flow-col">
          {#each columns as bar (bar.id)}
            <ContentButton class="relative size-full overflow-visible rounded-md text-xs hover:bg-primary/5 focus-visible:ring-inset"
              data-point-id={bar.id} aria-label={[bar.label, bar.display, ...(cumulative ? ['Σ ' + amount.format(bar.end)] : [])].join(' · ')}
              onpointerenter={() => active = bar.id} onpointerleave={() => active = undefined}
              onfocus={() => active = bar.id} onblur={() => active = undefined}
              onkeydown={event => { if (event.key === 'Escape') active = undefined }}
              onclick={() => onSelect(bar.id)}>
              <bdi class={['absolute start-0 top-full w-full truncate px-px pt-5 text-center font-normal text-muted-foreground', step < 56 && 'text-[11px]']}>{bar.label}</bdi>
            </ContentButton>
          {/each}
        </div>
      {/snippet}
    </ChartCore>
  </div>
</div>
