<!-- @component Compare value bands on one scale. The marker locates a probe without applying financial rules. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import { CheckCircleIcon } from '../../icon/index.js'
  import type { PlotDatum } from '../plot'

  let { data, locale, probe, onSelect }: {
    /** A row per interval with inclusive lower and exclusive upper bounds. */ data: readonly PlotDatum[]
    /** The language for the boundaries. */ locale: 'en' | 'ar'
    /** A point on the scale. */ probe?: number
    /** Select the records for one interval. */ onSelect: (id: string) => void
  } = $props()

  const number = $derived(new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 15 }))
  const bands = $derived([...data].sort((a, b) => (a.lower ?? -Infinity) - (b.lower ?? -Infinity)))
  const markers = $derived([...bands.flatMap(b => [b.lower, b.upper]), probe].filter((n): n is number => n != null && Number.isFinite(n)))
  const scale = $derived.by(() => {
    const low = markers.length ? Math.min(...markers) : 0
    const high = markers.length ? Math.max(...markers) : 1
    const pad = (high - low || 1) / 4
    const min = low - pad
    const span = high - low + 2 * pad
    return (value: number) => (value - min) * 100 / span
  })
  function expression(band: PlotDatum) {
    const from = band.lower == null ? '(−∞' : '[' + number.format(band.lower)
    const to = band.upper == null ? '+∞)' : number.format(band.upper) + ')'
    return from + ', ' + to
  }
</script>

<div class="grid max-h-96 min-w-0 grid-cols-1 gap-1.5 overflow-auto">
  {#each bands as band (band.id)}
    {const hit = $derived(probe != null && (band.lower == null || probe >= band.lower) && (band.upper == null || probe < band.upper))}
    {const start = $derived(band.lower == null ? 0 : scale(band.lower))}
    {const end = $derived(band.upper == null ? 100 : scale(band.upper))}
    <ContentButton data-point={band.id} data-matched={String(hit)} onclick={() => onSelect(band.id)}
      class="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border border-transparent p-3 hover:bg-muted focus-visible:ring-inset data-[matched=true]:border-primary/40 data-[matched=true]:bg-primary/5">
      <bdi class="justify-self-start text-start text-xs font-normal wrap-anywhere text-muted-foreground rtl:text-sm">{band.label}</bdi>
      <span class="inline-flex max-w-32 items-center gap-1.5 text-sm font-semibold wrap-anywhere tabular-nums [&_svg]:size-4">
        {#if hit}<CheckCircleIcon/>{/if}
        <bdi>{band.display}</bdi>
      </span>
      <bdi dir="ltr" class="col-span-2 justify-self-start font-medium tabular-nums">{expression(band)}</bdi>
      <span class="col-span-2 block h-4 w-full">
        <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" class="size-full rtl:-scale-x-100">
          <rect width="100" height="5" y="3.5" rx="1" class="fill-muted"/>
          <rect x={start} width={Math.max(0, end - start)} height="5" y="3.5" rx="0.6" class={hit ? 'fill-ui-series-4' : 'fill-ui-series-1/60'}/>
          {#if probe != null && Number.isFinite(probe)}
            <line x1={scale(probe)} x2={scale(probe)} y1="0" y2="12" vector-effect="non-scaling-stroke" stroke-width="2" class="stroke-foreground"/>
          {/if}
        </svg>
      </span>
      {#if band.detail}<bdi class="col-span-2 text-xs font-normal wrap-anywhere text-muted-foreground">{band.detail}</bdi>{/if}
    </ContentButton>
  {/each}
</div>
