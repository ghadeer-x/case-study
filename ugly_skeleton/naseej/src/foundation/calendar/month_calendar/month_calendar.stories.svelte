<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor } from 'storybook/test'
  import { getLocale, getTextDirection } from '../../../paraglide/runtime.js'
  import * as m from '../../../paraglide/messages.js'
  import { MonthCalendar } from '../index'
  const { Story } = defineMeta({ title: 'Naseej/Foundation/Month calendar', component: MonthCalendar, tags: ['autodocs', '!dev'] })
  const select = fn()
  // Sample data with a month-end meeting and a bilingual name.
  const meetings = [{ title: 'أسبوع الرياض · Riyadh', start: '2026-12-31', end: '2027-01-02' }]
</script>

<script lang="ts">
  let day = $state('2026-12-31')
</script>

{#snippet template(args: { entries: readonly { title: string; start: string; end: string }[] })}
  <MonthCalendar {day} locale={getLocale()} dir={getTextDirection()} today="2026-12-31" entries={args.entries}
    labels={{ next: m.story__work__view__next(), previous: m.story__work__view__previous(), today: m.story__work__view__today() }}
    select={value => { select(value); day = value }}/>
{/snippet}

<!-- Previous, next and today keep selection and heading in the same month across year boundaries. -->
<Story name="A reader changes months" {template} args={{ entries: meetings }} play={async ({ canvas, userEvent }) => {
  const current = canvas.getByRole('gridcell', { selected: true })
  await expect(current).toHaveAttribute('data-day', '2026-12-31')
  await expect(current).toHaveAccessibleName(new RegExp(meetings[0].title))
  await expect(current.closest('[dir]')).toHaveAttribute('dir', getTextDirection())
  await userEvent.click(canvas.getByRole('button', { name: m.story__work__view__next() }))
  await waitFor(() => expect(canvas.getByRole('gridcell', { selected: true })).toHaveAttribute('data-day', '2027-01-31'))
  await userEvent.click(canvas.getByRole('button', { name: m.story__work__view__today() }))
  await waitFor(() => expect(canvas.getByRole('gridcell', { selected: true })).toHaveAttribute('data-day', '2026-12-31'))
  await userEvent.click(canvas.getByRole('button', { name: m.story__work__view__previous() }))
  await expect(select).toHaveBeenLastCalledWith('2026-11-30')
}}/>

<!-- An empty calendar remains navigable by keyboard in both directions. -->
<Story name="Keyboard selection" {template} args={{ entries: [] }} play={async ({ canvas, userEvent }) => {
  const current = canvas.getByRole('gridcell', { selected: true })
  current.focus()
  await userEvent.keyboard('{ArrowUp}{Enter}')
  await expect(select).toHaveBeenLastCalledWith('2026-12-24')
  await waitFor(() => expect(canvas.getByRole('gridcell', { selected: true })).toHaveAttribute('data-day', '2026-12-24'))
}}/>
