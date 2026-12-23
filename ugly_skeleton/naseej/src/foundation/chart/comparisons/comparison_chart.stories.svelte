<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor } from 'storybook/test'
  import { getLocale, getTextDirection } from '../../../paraglide/runtime.js'
  import * as m from '../../../paraglide/messages.js'
  import type { PlotDatum } from '../plot'
  import ComparisonChart from './comparison_chart.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Chart/Comparisons', component: ComparisonChart,
    tags: ['autodocs'], args: { onSelect: fn() },
  })
  type Props = import('svelte').ComponentProps<typeof ComparisonChart>
  // Use sample facility IDs and the current locale for measured values.
  function sample(kind: Props['kind']): PlotDatum[] {
    const n = new Intl.NumberFormat(getLocale())
    const rows = (values: number[]) => values.map((value,i) => ({
      id: String(i), label: 'FAC-' + String(i + 1).padStart(3, '0'), value, display: n.format(value),
    }))
    if (kind === 'waterfall') return rows([40, 15, -5])
    if (kind === 'bullet' || kind === 'dumbbell') return rows([3.15, 3.4, 2.75]).map((row,i) => {
      const comparison = [3.75, 3, 2.75][i]
      return { ...row, comparison, comparisonDisplay: n.format(comparison) }
    })
    if (kind === 'scatter') return rows([93, 98, 100, 86]).map((row,i) => {
      const x = [87, 89, 91, 95][i]
      return { ...row, x, xDisplay: n.format(x) }
    })
    if (kind === 'histogram') return rows([1, 0, 5, 8]).map((row,i) => {
      const lower = 60 + i * 10
      return { ...row, lower, upper: lower + 10, label: n.format(lower) + '–' + n.format(lower + 10) }
    })
    if (kind === 'sankey') return rows([30, 15, 25]).map((row,i) => ({
      ...row, label: ['A', 'A', 'B'][i], series: ['C', 'D', 'D'][i],
    }))
    return rows([110, 45, 25])
  }
</script>

{#snippet template(args: Props)}
  <div class="mx-auto max-w-2xl">
    <ComparisonChart {...args} locale={getLocale()} label={m.story__database__welcome__chart()} data={sample(args.kind)}/>
  </div>
{/snippet}

<!-- The decrease starts at the increased balance and stops above the original amount. -->
<Story name="A waterfall connects signed changes" {template} args={{ kind: 'waterfall' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  await expect(canvas.getByRole('group', {name:m.story__database__welcome__chart()})).toHaveAttribute('dir', getTextDirection())
  await waitFor(() => {
    const bars = canvasElement.querySelectorAll('rect[data-mark]')
    expect(bars).toHaveLength(3)
    // A viewer can follow the endpoint across adjacent changes, in either direction.
    const [start, increase, decrease] = Array.from(bars, bar => bar.getBoundingClientRect())
    expect(start.height).toBeGreaterThan(0)
    expect(Math.abs(start.top - increase.bottom)).toBeLessThan(1)
    expect(Math.abs(increase.top - decrease.top)).toBeLessThan(1)
    expect(decrease.bottom).toBeLessThan(start.top)
    expect(decrease.left > start.left).toBe(getTextDirection() === 'ltr')
  })
  const point = canvas.getByRole('button', { name: /FAC-003/ })
  point.focus()
  await userEvent.keyboard('{Enter}')
  await expect(args.onSelect).toHaveBeenCalledWith('2')
}}/>

<!-- The marker stays visible when the actual amount equals the target. -->
<Story name="An actual meets its bullet target" {template} args={{ kind: 'bullet' }} play={async ({args, canvas, userEvent}) => {
  const point = await canvas.findByRole('button', {name: /FAC-003/})
  await expect(point.querySelector('[data-target]')).toBeVisible()
  await expect(point).toHaveAccessibleName(new RegExp(sample('bullet')[2].display))
  await userEvent.click(point)
  await expect(args.onSelect).toHaveBeenCalledWith('2')
}}/>

<!-- The two endpoints identify the original and the revised value on the same scale. -->
<Story name="A dumbbell compares two rates" {template} args={{ kind: 'dumbbell' }} play={async ({args, canvas, userEvent}) => {
  const point = await canvas.findByRole('button', {name: /FAC-001/})
  const [before, after] = point.querySelectorAll('circle')
  await waitFor(() => {
    const moved = after.getBoundingClientRect().x - before.getBoundingClientRect().x
    expect(getTextDirection() === 'rtl' ? moved : -moved).toBeGreaterThan(0)
  })
  await userEvent.click(point)
  await expect(args.onSelect).toHaveBeenCalledWith('0')
}}/>

<!-- A point and its accessible list entry refer to one particular document. -->
<Story name="A scatter point identifies both measurements" {template} args={{ kind: 'scatter' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  const point = await canvas.findByRole('button', {name: /FAC-002/})
  const datum = sample('scatter')[1]
  await expect(point).toHaveAccessibleName(new RegExp(datum.xDisplay + '.*' + datum.display))
  await waitFor(() => expect(canvasElement.querySelectorAll('circle[data-mark]')).toHaveLength(4))
  await userEvent.click(canvasElement.querySelector('circle[data-mark="1"]')!)
  await expect(args.onSelect).toHaveBeenCalledWith('1')
}}/>

<!-- An empty interval still has a keyboard target, so it can be inspected. -->
<Story name="A histogram keeps a zero interval" {template} args={{ kind: 'histogram' }} play={async ({args, canvas, userEvent}) => {
  const bin = sample('histogram')[1]
  const point = await canvas.findByRole('button', { name:new RegExp(bin.label) })
  point.focus()
  await userEvent.keyboard(' ')
  await expect(args.onSelect).toHaveBeenCalledWith('1')
}}/>

<!-- The area ratio stays proportional on a narrow display. -->
<Story name="A treemap preserves relative exposure" {template} args={{ kind: 'treemap' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  await waitFor(() => {
    const blocks = canvasElement.querySelectorAll('rect[data-mark]')
    expect(blocks).toHaveLength(3)
    const area = (i:number) => {
      const box = blocks[i].getBoundingClientRect()
      return box.width * box.height
    }
    expect(area(0) / area(1)).toBeCloseTo(110 / 45)
    // A tinted background keeps the dark and light foreground labels readable.
    expect(Number(getComputedStyle(blocks[0]).fillOpacity)).toBeLessThan(0.5)
  })
  await userEvent.click(canvas.getByRole('button', { name:/FAC-002/ }))
  await expect(args.onSelect).toHaveBeenCalledWith('1')
}}/>

<!-- Links leaving one source and entering a common destination remain separate selections. -->
<Story name="A Sankey link identifies a transfer" {template} args={{ kind: 'sankey' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  await waitFor(() => expect(canvasElement.querySelectorAll('path[data-mark]')).toHaveLength(3))
  const link = canvas.getByRole('button', { name: /A.*D/ })
  const path = canvasElement.querySelector('path[data-mark="1"]')!
  await userEvent.hover(path)
  await expect(canvas.getByRole('tooltip')).toHaveTextContent(new RegExp('A.*D.*' + sample('sankey')[1].display))
  await userEvent.click(path)
  await expect(args.onSelect).toHaveBeenCalledWith('1')
  link.focus()
  await userEvent.keyboard('{Enter}')
  await expect(args.onSelect).toHaveBeenCalledTimes(2)
}}/>
