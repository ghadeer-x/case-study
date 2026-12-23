<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, waitFor, within } from 'storybook/test'
  import { choose } from '../../storybook/select'
  import * as m from '../../paraglide/messages.js'
  import DateField from './date_field.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Calendar/Date field', component: DateField, tags: ['autodocs', '!dev'],
  })
</script>

<!-- Reject an impossible date and accept a leap day, including Arabic digits. -->
<Story name="Type a calendar day" play={async ({canvas, userEvent}) => {
  const field = canvas.getByRole('textbox', { name: m.story__page__fields__date() })
  await userEvent.type(field, '2026-02-29')
  await expect(field).toBeInvalid()
  await userEvent.clear(field)
  await userEvent.type(field, '٢٠٢٨-٠٢-٢٩')
  await expect(field).toBeValid()
  await expect(new FormData(field.closest('form')!).get('day')).toBe('2028-02-29')
}}>
  {#snippet template()}
    <form><DateField label={m.story__page__fields__date()} name="day" required/></form>
  {/snippet}
</Story>

<!-- Changing the day and hour preserves the other time parts without a time zone conversion. -->
<Story name="Schedule a local time" play={async ({canvas, userEvent, canvasElement}) => {
  const field = canvas.getByRole('textbox', { name: m.story__page__fields__datetime() })
  const trigger = canvas.getByRole('button', { name: m.naseej__calendar__open() })
  await userEvent.click(trigger)
  const popup = within(await within(canvasElement.ownerDocument.body).findByRole('dialog'))
  await choose(userEvent, popup.getByRole('combobox', {name: m.naseej__calendar__hour()}), '14')
  await userEvent.click(popup.getByRole('gridcell', { selected: true }))
  await waitFor(() => expect(trigger).toHaveFocus())
  await expect(field).toHaveValue('2026-11-03T14:15:21.123')
  await userEvent.click(trigger)
  await userEvent.keyboard('{ArrowDown}{Enter}')
  await waitFor(() => expect(field).toHaveValue('2026-11-10T14:15:21.123'))
}}>
  {#snippet template()}
    <DateField label={m.story__page__fields__datetime()} value="2026-11-03T12:15:21.123" withTime/>
  {/snippet}
</Story>
