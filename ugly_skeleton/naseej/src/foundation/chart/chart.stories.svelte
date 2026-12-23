<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor } from 'storybook/test'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'
  import * as m from '../../paraglide/messages.js'
  import Chart from './chart.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Chart', component: Chart, tags: ['autodocs', '!dev'],
    args: { onSelect: fn() },
  })
  function values() {
    const locale = getLocale()
    const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2 })
    const date = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' })
    return [3.5, 4, 4, 3.5].map((value, i) => {
      const id = ['2025-09-30', '2025-12-31', '2026-03-31', '2026-06-30'][i]
      return { id, label: date.format(new Date(id)), value, display: number.format(value) }
    })
  }
</script>

{#snippet template(args: import('svelte').ComponentProps<typeof Chart>)}
  <div class="mx-auto max-w-2xl">
    <Chart {...args} locale={getLocale()} label={m.story__database__welcome__limits()}
      data={args.kind === 'number' ? values().slice(-1) : values()}/>
  </div>
{/snippet}

<!-- A reviewer opens the exact date selected from two equal values. -->
<Story name="Compare reporting dates" {template} args={{ kind: 'line' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  await expect(canvas.getByRole('group')).toHaveAttribute('dir', getTextDirection(getLocale()))
  const points = await canvas.findAllByRole('button')
  await waitFor(() => {
    const marks = canvasElement.querySelectorAll('[data-slot=chart] circle')
    expect(marks).toHaveLength(points.length)
    points.forEach((button, i) => {
      const dot = marks[i].getBoundingClientRect()
      const target = button.getBoundingClientRect()
      expect(dot.width).toBeGreaterThan(0)
      expect(Math.abs(dot.x + dot.width / 2 - target.x - target.width / 2)).toBeLessThan(1)
    })
  })
  await userEvent.tab()
  await userEvent.tab()
  await expect(points[1]).toHaveFocus()
  await expect(canvas.getByRole('tooltip')).toHaveTextContent(values()[1].display)
  await userEvent.keyboard('{Enter}')
  await expect(args.onSelect).toHaveBeenCalledWith(values()[1].id)
}}/>

<!-- Point at a bar for its exact value, then open the matching rows. -->
<Story name="Vertical bars" {template} args={{ kind: 'bar' }} play={async ({args, canvas, userEvent}) => {
  const bars = await canvas.findAllByRole('button')
  await userEvent.hover(bars[2])
  await expect(canvas.getByRole('tooltip')).toHaveTextContent(values()[2].label)
  await userEvent.click(bars[2])
  await expect(args.onSelect).toHaveBeenCalledWith(values()[2].id)
}}/>

<!-- Horizontal bars expose the same record groups. -->
<Story name="Horizontal bars" {template} args={{ kind: 'horizontal' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  const bars = await canvas.findAllByRole('button')
  await waitFor(() => {
    const marks = canvasElement.querySelectorAll('[data-slot=chart] rect')
    expect(marks).toHaveLength(bars.length)
    const first = marks[0].getBoundingClientRect()
    const second = marks[1].getBoundingClientRect()
    expect(second.width).toBeGreaterThan(first.width)
    const start = getLocale() === 'ar' ? 'right' : 'left'
    expect(Math.abs(second[start] - first[start])).toBeLessThan(1)
  })
  await userEvent.click(bars[3])
  await expect(args.onSelect).toHaveBeenCalledWith(values()[3].id)
}}/>

<!-- Each segment also has a keyboard-accessible legend item. -->
<Story name="Donut with legend" {template} args={{ kind: 'donut' }} play={async ({args, canvas, canvasElement, userEvent}) => {
  const legend = await canvas.findAllByRole('button')
  await waitFor(() => expect(canvasElement.querySelectorAll('svg .lc-arc-line')).toHaveLength(4))
  const segment = canvasElement.querySelectorAll('svg .lc-arc-line')[1]
  await userEvent.hover(segment)
  await expect(canvas.getByRole('tooltip')).toHaveTextContent(values()[1].label)
  await userEvent.click(segment)
  await expect(args.onSelect).toHaveBeenCalledWith(values()[1].id)
  await userEvent.click(legend[0])
  await expect(args.onSelect).toHaveBeenCalledWith(values()[0].id)
}}/>

<!-- A single measure retains the host's exact formatted result. -->
<Story name="One number" {template} args={{ kind: 'number' }} play={async ({args, canvas, userEvent}) => {
  const number = canvas.getByRole('button')
  await expect(number).toHaveTextContent(values()[3].display)
  await userEvent.click(number)
  await expect(args.onSelect).toHaveBeenCalledWith(values()[3].id)
}}/>
