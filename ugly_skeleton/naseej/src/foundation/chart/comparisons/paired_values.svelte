<!-- @component Compare an actual value with its target, or a revised value with its original. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import type { PlotDatum } from '../plot'

  let { kind, data, locale, onSelect }: {
    kind: 'bullet' | 'dumbbell'
    data: readonly PlotDatum[]
    locale: 'en' | 'ar'
    onSelect: (id: string) => void
  } = $props()
  const rtl = $derived(locale === 'ar')
  const bullet = $derived(kind === 'bullet')
  const rows = $derived(data.flatMap(d => typeof d.comparison === 'number' && Number.isFinite(d.comparison)
    ? [{ ...d, comparison:d.comparison }] : []))
  const values = $derived(rows.flatMap(d => [d.value, d.comparison]))
  const low = $derived(bullet ? Math.min(0, ...values) : Math.min(...values))
  const high = $derived(bullet ? Math.max(0, ...values) : Math.max(...values))
  const number = $derived(new Intl.NumberFormat(locale, {maximumSignificantDigits:12}))
  // Pixel spacing at either end leaves room for markers at the extremes.
  let width = $state(0)
  function x(value:number) {
    const share = high === low ? 0.5 : (value - low) / (high - low)
    return 8 + Math.max(0, width - 16) * (rtl ? 1 - share : share)
  }
</script>

<div bind:clientWidth={width} class="max-h-96 w-full min-w-0 overflow-y-auto tabular-nums">
  {#each rows as row (row.id)}
    {const then = $derived(row.comparisonDisplay ?? number.format(row.comparison))}
    {const target = $derived(x(row.comparison))}
    {const actual = $derived(x(row.value))}
    <ContentButton class="grid w-full grid-cols-1 gap-1 rounded-md py-2 text-xs hover:bg-primary/5 focus-visible:ring-inset"
      data-point-id={row.id} onclick={() => onSelect(row.id)}>
      <span class="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2">
        <bdi class="truncate font-medium text-foreground">{row.label}</bdi>
        <span class="ms-auto inline-flex items-center gap-2 font-normal">
          {#if bullet}
            <bdi class="font-semibold">{row.display}</bdi>
            <span aria-hidden="true" class="h-3 w-0.5 bg-foreground"></span>
            <bdi class="text-muted-foreground">{then}</bdi>
          {:else}
            <bdi class="text-muted-foreground">{then}</bdi><span aria-hidden="true">{rtl ? '←' : '→'}</span>
            <bdi class="font-semibold">{row.display}</bdi>
          {/if}
        </span>
      </span>
      <svg aria-hidden="true" width="100%" height="24" class="size-auto! h-6! w-full! overflow-visible">
        {#if bullet}
          <rect x="8" y="5" width={Math.max(0, width - 16)} height="14" rx="3" class="fill-muted"/>
          <rect data-mark={row.id} x={Math.min(x(0), actual)} y="7" width={Math.abs(actual - x(0))} height="10" rx="2" class="fill-primary/85"/>
          <line data-target x1={target} x2={target} y1="1" y2="23" stroke-width="3" class="stroke-foreground"/>
        {:else}
          <line x1="8" x2={width-8} y1="12" y2="12" class="stroke-border"/>
          <line x1={target} x2={actual} y1="12" y2="12" class="stroke-primary/65" stroke-width="4"/>
          <circle data-target cx={target} cy="12" r="6.5" class="fill-background stroke-muted-foreground" stroke-width="2"/>
          <circle data-mark={row.id} cx={actual} cy="12" r="5" class="fill-primary stroke-background" stroke-width="1"/>
        {/if}
      </svg>
    </ContentButton>
  {/each}
  {#if rows.length && low !== high}
    <div class="flex justify-between px-2 text-muted-foreground" aria-hidden="true"><bdi>{number.format(low)}</bdi><bdi>{number.format(high)}</bdi></div>
  {/if}
</div>
