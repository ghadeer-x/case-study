<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor } from 'storybook/test'
  import { getLocale, getTextDirection } from '../../../paraglide/runtime.js'
  import * as m from '../../../paraglide/messages.js'
  import type { PlotDatum } from '../plot'
  import SeriesChart from './series_chart.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Chart/Series', component: SeriesChart, tags: ['autodocs', '!dev'],
    args: { onSelect: fn() },
  })

  function margins(): PlotDatum[] {
    const format = new Intl.NumberFormat(getLocale(), { style: 'percent', minimumFractionDigits: 2 })
    const sources = ['FAC-002 §3', 'FAC-002 §1(a)', 'FAC-002 §1(b)']
    const caption = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    return [3.75, 3.50, 3.15].map((value, i) => {
      const date = ['2025-01-10', '2025-07-01', '2025-12-01'][i]
      return { id: date, date, value, detail: sources[i], label: caption.format(new Date(date)), display: format.format(value / 100) }
    })
  }

  function tranches(): PlotDatum[] {
    const names = [m.story__database__welcome__term(), m.story__database__welcome__capex(), m.story__database__welcome__revolver()]
    return [110, 45, 25].map((value, i) => ({
      id: 'tranche-' + i, label: 'FAC-005', series: names[i], value, display: new Intl.NumberFormat(getLocale()).format(value),
    }))
  }

  function observations(): PlotDatum[] {
    const months = new Intl.DateTimeFormat(getLocale(), { month: 'short', timeZone: 'UTC' })
    const number = new Intl.NumberFormat(getLocale())
    return [0, 1, 2, 3].flatMap(i => {
      const date = '2025-0' + (i + 1) + '-01'
      const label = months.format(new Date(date))
      return [
        { id: 'a' + i, date, label, series: 'A', value: i, display: number.format(i) },
        { id: 'b' + i, date, label, series: 'B', value: 7 - i, display: number.format(7 - i) },
      ]
    })
  }
</script>

{#snippet template(args: import('svelte').ComponentProps<typeof SeriesChart>)}
  <div class="mx-auto max-w-2xl">
    <SeriesChart {...args} label={args.kind === 'stacked_bar' ? m.story__database__welcome__amount() : m.story__database__welcome__chart()}
      locale={getLocale()} data={args.data ?? (args.kind === 'step' ? margins() : args.kind === 'stacked_bar' ? tranches() : observations())}/>
  </div>
{/snippet}

<!-- Each change takes effect on its own date. The vertical jump occurs at the next point. -->
<Story name="A new margin replaces the previous rate" {template} args={{kind:'step'}}
  play={async ({ canvas, canvasElement, args, userEvent }) => {
    await expect(canvas.getByRole('group')).toHaveAttribute('dir', getTextDirection())
    const points = await canvas.findAllByRole('button')
    await waitFor(() => {
      const path = canvasElement.querySelector('[data-stroke]')?.getAttribute('d')
      expect(path).toMatch(/^M[^H]+H[^V]+V[^H]+H[^V]+V/)
      const steps = canvasElement.querySelectorAll('circle[data-mark]')
      expect(steps).toHaveLength(3)
      const first = steps[0].getBoundingClientRect()
      const next = steps[1].getBoundingClientRect()
      expect(next.y).toBeGreaterThan(first.y)
      expect(next.x > first.x).toBe(getTextDirection() === 'ltr')
    })
    await userEvent.tab()
    await userEvent.tab()
    await expect(points[1]).toHaveFocus()
    await expect(canvas.getByRole('tooltip')).toHaveTextContent(margins()[1].display)
    await expect(canvas.getByRole('tooltip')).toHaveTextContent('FAC-002 §1(a)')
    await userEvent.keyboard('{Enter}')
    await expect(args.onSelect).toHaveBeenCalledWith('2025-07-01')
  }}/>

<!-- The three dates remain legible on a phone, including longer Arabic month names. -->
<Story name="Effective dates on a phone" args={{kind:'step'}}
  play={async ({ canvas, canvasElement }) => {
    await canvas.findAllByRole('button')
    await waitFor(() => {
      const labels = [...canvasElement.querySelectorAll<HTMLDivElement>('foreignObject [dir="auto"]')]
      expect(labels).toHaveLength(3)
      const boxes = labels.map(el => el.getBoundingClientRect()).sort((a,b) => a.left - b.left)
      expect(boxes[0].right).toBeLessThanOrEqual(boxes[1].left + 1)
      expect(boxes[1].right).toBeLessThanOrEqual(boxes[2].left + 1)
      for (const el of labels) expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth)
      const changed = canvasElement.querySelectorAll('circle[data-mark]')[1].getBoundingClientRect()
      const caption = [...canvasElement.querySelectorAll('text')].find(el => el.textContent === margins()[1].display)
      expect(caption?.getBoundingClientRect().top).toBeGreaterThan(changed.bottom)
    })
  }}>
  {#snippet template(args)}
    <div class="w-68"><SeriesChart {...args} data={margins()} locale={getLocale()} label={m.story__database__welcome__chart()}/></div>
  {/snippet}
</Story>

<!-- A 180 million facility has three contiguous segments. Each opens its own tranche. -->
<Story name="A reviewer selects a tranche" {template} args={{kind:'stacked_bar'}}
  play={async ({ canvas, canvasElement, args, userEvent }) => {
    const bars = await canvas.findAllByRole('button')
    await waitFor(() => {
      const segments = [...canvasElement.querySelectorAll('rect[data-mark]')].map(e => e.getBoundingClientRect())
      expect(segments).toHaveLength(3)
      const height = segments.reduce((sum, piece) => sum + piece.height, 0)
      expect(height).toBeGreaterThan(100)
      expect(segments[0].height / height).toBeCloseTo(110 / 180, 3)
      expect(segments[1].bottom).toBeCloseTo(segments[0].top)
      expect(segments[2].bottom).toBeCloseTo(segments[1].top)
    })
    await userEvent.hover(bars[1])
    await expect(canvas.getByRole('tooltip')).toHaveTextContent(m.story__database__welcome__capex())
    await userEvent.click(bars[1])
    await expect(args.onSelect).toHaveBeenCalledWith('tranche-1')
  }}/>

<!-- Multiple measurements at the same date remain individually selectable, including zero. -->
<Story name="Two series on the same dates" {template} args={{kind:'multi_line'}}
  play={async ({ canvas, canvasElement, args, userEvent }) => {
    const marks = await canvas.findAllByRole('button')
    await expect(canvasElement.querySelectorAll('[data-stroke]')).toHaveLength(2)
    await expect(marks).toHaveLength(8)
    await userEvent.click(marks[0])
    await expect(args.onSelect).toHaveBeenCalledWith('a0')
    await userEvent.click(marks[1])
    await expect(args.onSelect).toHaveBeenCalledWith('b0')
  }}/>

<!-- An absent observation must break its own line. It is neither zero nor a measured interpolation. -->
<Story name="A gap in one series" args={{kind:'multi_line'}}
  play={async ({ canvas, canvasElement }) => {
    const marks = await canvas.findAllByRole('button')
    await expect(marks).toHaveLength(7)
    await expect(canvasElement.querySelector('[data-stroke="A"]')?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
    await expect(canvasElement.querySelector('[data-stroke="B"]')?.getAttribute('d')?.match(/M/g)).toHaveLength(1)
  }}>
  {#snippet template(args)}<SeriesChart {...args} data={observations().filter(p => p.id !== 'a1')}
    locale={getLocale()} label={m.story__database__welcome__chart()}/>{/snippet}
</Story>

<!-- No record and no mark should exist when filters leave the result empty. -->
<Story name="Empty result" {template} args={{kind:'multi_line', data:[]}}
  play={async ({ canvas }) => {
    await expect(canvas.queryAllByRole('button')).toHaveLength(0)
  }}/>

<!-- A narrow trend fits inside a value cell, without full-size axes or a legend. -->
<Story name="A small trend opens the final measurement" args={{kind:'sparkline'}}
  play={async ({ canvas, canvasElement, userEvent, args }) => {
    const points = await canvas.findAllByRole('button')
    await waitFor(() => {
      const graphic = canvasElement.querySelector('.lc-layout-svg')!
      expect(graphic.getBoundingClientRect().height).toBeLessThanOrEqual(64)
      expect(graphic.querySelectorAll('text')).toHaveLength(0)
    })
    await userEvent.click(points[2])
    await expect(args.onSelect).toHaveBeenCalledWith(margins()[2].id)
  }}>
  {#snippet template(args)}
    <div class="w-40"><SeriesChart {...args} data={margins()} locale={getLocale()} label={m.story__database__welcome__chart()}/></div>
  {/snippet}
</Story>

<!-- Two changing components keep a constant combined total. Select a component for its individual amount. -->
<Story name="A changing composition holds its total" {template} args={{kind:'stacked_area'}}
  play={async ({ canvas, canvasElement, userEvent, args }) => {
    const points = await canvas.findAllByRole('button')
    await waitFor(() => {
      expect(canvasElement.querySelectorAll('[data-area]')).toHaveLength(2)
      const first = canvasElement.querySelector('[data-mark=b0]')!.getBoundingClientRect()
      const last = canvasElement.querySelector('[data-mark=b3]')!.getBoundingClientRect()
      expect(first.y).toBeCloseTo(last.y)
    })
    await userEvent.click(points[7])
    await expect(args.onSelect).toHaveBeenCalledWith('b3')
  }}/>
