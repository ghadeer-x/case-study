<!-- @component Render a matrix of evidence states or magnitudes with one action per supplied observation. -->
<script lang="ts">
  import { ContentButton } from '../../button/index.js'
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../data_table/index.js'
  import type { PlotDatum } from '../plot'

  let { data, label, onSelect }: {
    /** Supply one point for each known row and column. Empty intersections stay empty. */ data: readonly PlotDatum[]
    /** The name of this matrix. */ label: string
    /** Open evidence for the selected intersection. */ onSelect: (id: string) => void
  } = $props()

  const columns = $derived([...new Set(data.map(d => d.series ?? ''))])
  const rows = $derived.by(() => {
    const matrix = new Map<string, Map<string, PlotDatum>>()
    for (const point of data) {
      const row = matrix.get(point.label) ?? new Map<string, PlotDatum>()
      row.set(point.series ?? '', point)
      matrix.set(point.label, row)
    }
    return [...matrix.entries()]
  })
  const colors = {
    verified: 'bg-ui-series-4/15 hover:bg-ui-series-4/25',
    conflict: 'bg-destructive/15 hover:bg-destructive/25',
    missing: 'bg-ui-series-2/15 hover:bg-ui-series-2/25',
    unknown: 'border border-dashed border-muted-foreground/50 bg-muted/40 hover:bg-muted',
  }
  const symbols = { verified: '✓', conflict: '!', missing: '−', unknown: '?' }
  const peak = $derived(Math.max(0, ...data.map(point => Math.abs(point.value))))
  function intensity(value: number) {
    if (!value) return 'bg-muted/50 hover:bg-muted'
    const ratio = Math.abs(value) / peak
    return ratio < 0.33 ? 'bg-ui-series-1/10 hover:bg-ui-series-1/20'
      : ratio < 0.66 ? 'bg-ui-series-1/20 hover:bg-ui-series-1/30' : 'bg-ui-series-1/35 hover:bg-ui-series-1/40'
  }
</script>

<div class="min-w-0 [&_[data-slot=table-container]]:max-h-96 [&_[data-slot=table-container]]:overflow-auto">
  <Table aria-label={label} class="border-separate border-spacing-1 text-xs rtl:text-sm">
    <TableHeader class="sticky top-0 z-10 bg-background">
      <TableRow class="hover:bg-transparent">
        <TableCell class="sticky start-0 bg-background"></TableCell>
        {#each columns as col (col)}
          <TableHead scope="col" class="min-w-20 px-1 py-1 text-center wrap-anywhere whitespace-normal text-muted-foreground">
            <bdi>{col || label}</bdi>
          </TableHead>
        {/each}
      </TableRow>
    </TableHeader>
    <TableBody>
      {#each rows as [row, cells] (row)}
        <TableRow class="hover:bg-transparent">
          <TableHead scope="row" class="sticky start-0 z-[1] w-24 min-w-20 bg-background px-1 py-1 text-start wrap-anywhere whitespace-normal">
            <bdi>{row}</bdi>
          </TableHead>
          {#each columns as col (col)}
            {const point = $derived(cells.get(col))}
            <TableCell class="h-11 p-0 text-center whitespace-normal">
              {#if point}
                <ContentButton data-point={point.id} data-status={point.status}
                  aria-label={[row, col, point.display].filter(Boolean).join(' · ')}
                  onclick={() => onSelect(point.id)}
                  class={['h-full min-h-11 w-full justify-center gap-1 rounded-md p-1 text-center text-xs text-foreground tabular-nums focus-visible:ring-inset rtl:text-sm',
                    point.status ? colors[point.status] : intensity(point.value)]}>
                  {#if point.status}<span class="font-bold" aria-hidden="true">{symbols[point.status]}</span>{/if}
                  <bdi class="min-w-0 wrap-anywhere">{point.display}</bdi>
                </ContentButton>
              {:else}
                <span class="text-muted-foreground" aria-hidden="true">—</span>
              {/if}
            </TableCell>
          {/each}
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
