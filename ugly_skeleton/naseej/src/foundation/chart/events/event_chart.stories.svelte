<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn } from 'storybook/test'
  import type { ComponentProps } from 'svelte'
  import { getLocale, getTextDirection } from '../../../paraglide/runtime.js'
  import * as m from '../../../paraglide/messages.js'
  import type { PlotDatum } from '../plot'
  import EventChart from './event_chart.svelte'

  type Props = ComponentProps<typeof EventChart>
  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Chart/Events', component: EventChart, tags: ['autodocs', '!dev'],
    args: { onSelect: fn() },
  })

  // Sample data from the dated FAC-001 tests, FAC-005 pricing terms and a review queue.
  function examples(kind: Props['kind']): PlotDatum[] {
    const locale = getLocale()
    const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2 })
    const count = new Intl.NumberFormat(locale)
    if (kind === 'timeline') {
      return ['2025-09-30', '2025-12-31', '2026-03-31', '2026-06-30'].map((date, i) => {
        const value = i === 1 || i === 2 ? 4 : 3.5
        return { id: date, date, label: m.story__database__welcome__leverage(), value, display: number.format(value),
          detail: value === 4 ? m.story__database__welcome__amendment() : m.story__database__welcome__agreement() }
      })
    }
    if (kind === 'range') {
      return [2.75, 3.05, 3.40].map((value, i) => ({
        id: 'band-' + i, label: m.story__database__welcome__leverage(), value, display: number.format(value) + '%',
        lower: [undefined, 2, 3][i], upper: [2, 3, undefined][i],
      }))
    }
    if (kind === 'heatmap') {
      const statuses = ['conflict', 'missing', 'verified', 'unknown'] as const
      const names = locale === 'ar' ? ['تعارض', 'مفقود', 'موثّق', 'غير معروف'] : ['Conflict', 'Missing', 'Verified', 'Unknown']
      return statuses.map((status, i) => ({
        id: status, status, label: i < 2 ? 'FAC-004' : 'FAC-005', series: i % 2 ? m.story__database__welcome__amount() : m.story__database__welcome__reference(),
        value: i, display: names[i],
      }))
    }
    if (kind === 'calendar') {
      return ['2024-02-27', '2024-02-29', '2024-03-01'].map((date, i) => ({
        id: date, date, label: m.story__page__history__review(), value: i, display: count.format(i),
      }))
    }
    if (kind === 'gantt') {
      return [
        { id: 'a', label: m.story__database__welcome__term(), date:'2025-01-01', end:'2025-01-04', value:4, display: count.format(4) },
        { id: 'b', label: m.story__database__welcome__capex(), date:'2025-01-03', end:'2025-01-03', value:1, display: count.format(1) },
      ]
    }
    return [0, 4].map((value, i) => ({
      id: String(i), label: i ? m.story__page__history__review() : m.story__billing__pending(), value, display: count.format(value),
    }))
  }
</script>

{#snippet template(args: Props)}
  <div class="mx-auto max-w-2xl">
    <EventChart {...args} locale={getLocale()} label={m.story__database__welcome__limits()} data={args.data ?? examples(args.kind)}/>
  </div>
{/snippet}

<!-- Only named test dates have limits. Two tests share the same relief but open separate evidence. -->
<Story {template} name="A reviewer opens the second relief date" args={{kind:'timeline'}} play={async ({args, canvas, userEvent}) => {
  await expect(canvas.getByRole('group', {name:m.story__database__welcome__limits()})).toHaveAttribute('dir', getTextDirection())
  const entries = canvas.getAllByRole('button')
  await expect(entries).toHaveLength(4)
  await expect(entries[2]).toHaveTextContent(m.story__database__welcome__amendment())
  await expect(entries[3]).toHaveTextContent(m.story__database__welcome__agreement())
  await userEvent.tab()
  await userEvent.tab()
  await userEvent.tab()
  await expect(entries[2]).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await expect(args.onSelect).toHaveBeenCalledWith('2026-03-31')
}}/>

<!-- A ratio of exactly two is inside the middle band. -->
<Story {template} name="Leverage reaches the middle band" args={{kind:'range', probe:2}} play={async ({args, canvas, userEvent}) => {
  const intervals = canvas.getAllByRole('button')
  await expect(intervals.map(item => item.dataset.matched)).toEqual(['false', 'true', 'false'])
  await expect(intervals[1]).toHaveTextContent(examples('range')[1].display)
  await userEvent.click(intervals[1])
  await expect(args.onSelect).toHaveBeenCalledWith('band-1')
}}/>

<!-- The top band owns its lower endpoint. -->
<Story {template} name="Leverage reaches the top band" args={{kind:'range', probe:3}} play={async ({canvas}) => {
  await expect(canvas.getAllByRole('button').map(item => item.dataset.matched)).toEqual(['false', 'false', 'true'])
}}/>

<!-- A cell without a verdict is distinct from a missing field. -->
<Story {template} name="A reviewer inspects unresolved evidence" args={{kind:'heatmap'}} play={async ({args, canvas, userEvent}) => {
  const cells = canvas.getAllByRole('button')
  await expect(cells).toHaveLength(4)
  await expect(cells[1]).toHaveTextContent(examples('heatmap')[1].display)
  await expect(cells[3]).toHaveTextContent(examples('heatmap')[3].display)
  await userEvent.click(cells[3])
  await expect(args.onSelect).toHaveBeenCalledWith('unknown')
}}/>

<!-- A count of zero remains available for inspection. -->
<Story {template} name="An analyst checks an empty queue" args={{kind:'kpi'}} play={async ({args, canvas, userEvent}) => {
  const cards = canvas.getAllByRole('button')
  await expect(cards[0]).toHaveTextContent(examples('kpi')[0].display)
  await userEvent.click(cards[0])
  await expect(args.onSelect).toHaveBeenCalledWith('0')
}}/>

<!-- The host provides an empty state when no dated records are available. -->
<Story {template} name="Empty timeline" args={{kind:'timeline', data:[]}} play={async ({canvas}) => {
  await expect(canvas.queryByRole('button')).not.toBeInTheDocument()
}}/>

<!-- Zero is a known daily count. A date with no observation has no action. -->
<Story {template} name="A reader checks leap day" args={{kind:'calendar'}} play={async ({args, canvas, userEvent}) => {
  const observed = canvas.getAllByRole('button')
  await expect(observed.map(item => item.dataset.point)).toEqual(['2024-02-27', '2024-02-29', '2024-03-01'])
  await expect(observed[0]).toHaveTextContent(examples('calendar')[0].display)
  await userEvent.click(observed[1])
  await expect(args.onSelect).toHaveBeenCalledWith('2024-02-29')
}}/>

<!-- A one-day obligation occupies a full day even when its start and end coincide. -->
<Story {template} name="A reader opens the one-day task" args={{kind:'gantt'}} play={async ({args, canvas, userEvent}) => {
  const tasks = canvas.getAllByRole('button')
  const span = tasks[1].querySelector('[data-duration]')
  await expect(span).toHaveAttribute('data-duration', '1')
  // The bar must sit under its own day on the mirrored axis, including at narrow widths.
  await expect(span).toHaveAttribute('x', getTextDirection() === 'rtl' ? '25' : '50')
  await expect(span).toHaveAttribute('width', '25')
  await userEvent.click(tasks[1])
  await expect(args.onSelect).toHaveBeenCalledWith('b')
}}/>
