<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor, within } from 'storybook/test'
  import * as m from '../../paraglide/messages.js'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'
  import { choose } from '../../storybook/select'
  import Select from './select.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Select', component: Select, tags: ['autodocs', '!dev'],
  })
  const invoices = () => [
    { value: '', label: m.story__billing__invoice() },
    { value: 'due', label: m.story__billing__due() },
    { value: 'paid', label: m.story__billing__paid() },
  ]
  const request = fn()
</script>

<script lang="ts">
  let selected = $state('')
</script>

<!-- The popup belongs to the component and supports keyboard selection inside a form. -->
<Story name="Choose a status with the keyboard" play={async ({canvas, canvasElement, userEvent}) => {
  const field = canvas.getByRole('combobox', { name: m.story__billing__invoice() })
  const form = field.closest('form')!
  await expect(canvasElement.querySelector('select')).toBeNull()
  await expect(form.checkValidity()).toBe(false)
  await userEvent.tab()
  await expect(field).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  const popup = await within(canvasElement.ownerDocument.body).findByRole('listbox')
  await expect(getComputedStyle(popup).direction).toBe(getTextDirection(getLocale()))
  await expect(popup).toBeVisible()
  await expect(popup.id).toBe(field.getAttribute('aria-controls'))
  await userEvent.keyboard('{End}{Enter}')
  await waitFor(() => expect(field).toHaveFocus())
  await expect(field).toHaveTextContent(m.story__billing__paid())
  await expect(form.checkValidity()).toBe(true)
  await expect(new FormData(form).get('status')).toBe('paid')
}}>
  {#snippet template()}
    <form>
      <Select name="status" aria-label={m.story__billing__invoice()} bind:value={selected} items={invoices()} required/>
    </form>
  {/snippet}
</Story>

<!-- Escape leaves the saved selection in place. The list stays open at the end for visual review. -->
<Story name="Open menu" play={async ({canvas, canvasElement, userEvent}) => {
  const field = canvas.getByRole('combobox', { name: m.story__billing__invoice() })
  await userEvent.click(field)
  await userEvent.keyboard('{End}{Escape}')
  await waitFor(() => expect(field).toHaveFocus())
  await expect(field).toHaveTextContent(m.story__billing__due())
  await userEvent.click(field)
  const popup = await within(canvasElement.ownerDocument.body).findByRole('listbox')
  await expect(within(popup).getByRole('option', { selected: true })).toHaveTextContent(m.story__billing__due())
  await expect(within(popup).getByRole('option', { name: m.story__billing__invoice() })).toHaveAttribute('aria-disabled', 'true')
}}>
  {#snippet template()}
    <Select aria-label={m.story__billing__invoice()} value="due" items={invoices().map(item => ({ ...item, disabled: !item.value }))}/>
  {/snippet}
</Story>

<!-- A refused request leaves the confirmed value in the trigger and form. -->
<Story name="Wait for confirmation" play={async ({canvas, userEvent}) => {
  const field = canvas.getByRole('combobox', { name: m.story__billing__invoice() })
  await choose(userEvent, field, 'paid')
  await expect(request).toHaveBeenCalledWith('paid')
  await expect(field).toHaveTextContent(m.story__billing__due())
  await expect(new FormData(field.closest('form')!).get('status')).toBe('due')
}}>
  {#snippet template()}
    <form>
      <Select name="status" aria-label={m.story__billing__invoice()} value="due" items={invoices()} onValueChange={request}/>
    </form>
  {/snippet}
</Story>

<!-- A locked choice keeps its value visible. -->
<Story name="Disabled" play={async ({canvas}) => {
  const field = canvas.getByRole('combobox', { name: m.story__billing__invoice() })
  await expect(field).toBeDisabled()
  await expect(field).toHaveTextContent(m.story__billing__paid())
}}>
  {#snippet template()}
    <Select aria-label={m.story__billing__invoice()} value="paid" items={invoices()} disabled/>
  {/snippet}
</Story>
