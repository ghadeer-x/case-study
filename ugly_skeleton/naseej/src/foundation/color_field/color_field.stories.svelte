<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor, within } from 'storybook/test'
  import * as m from '../../paraglide/messages.js'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'
  import ColorField from './color_field.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Color field', component: ColorField, tags: ['autodocs', '!dev'],
  })
  const presets = ['#255a49', '#893944']
  const request = fn()
</script>

<script lang="ts">
  let color = $state('#255a49')
</script>

<!-- A color can be entered exactly, adjusted by keyboard and chosen from the same presets in both languages. -->
<Story name="The keyboard adjusts an exact color" play={async ({ canvas, canvasElement, userEvent }) => {
  const trigger = canvas.getByRole('button', { name: m.story__page__styles__text() })
  await expect(canvasElement.querySelector('input[type="color"]')).toBeNull()
  await userEvent.tab()
  await expect(trigger).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  const panel = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: m.story__page__styles__text() })
  await expect(getComputedStyle(panel).direction).toBe(getTextDirection(getLocale()))
  const code = within(panel).getByRole('textbox', { name: m.naseej__color_field__hex() })
  await expect(code).toHaveAttribute('dir', 'ltr')
  await waitFor(() => expect(code).toHaveFocus())
  await userEvent.clear(code)
  await userEvent.type(code, '#01A7F0{Enter}')
  await expect(trigger).toHaveAttribute('data-value', '#01a7f0')
  await expect(getComputedStyle(within(trigger).getByRole('img')).backgroundColor).toBe('rgb(1, 167, 240)')
  await userEvent.clear(code)
  await userEvent.type(code, '#12345678{Enter}')
  await expect(code).toHaveValue('#01a7f0')
  const area = within(panel).getByRole('slider', { name: m.naseej__color_field__area() })
  await expect(getComputedStyle(area.parentElement!).backgroundImage).toContain('gradient')
  const original = area.getAttribute('aria-valuetext')
  area.focus()
  await userEvent.keyboard('{ArrowDown}')
  await expect(area).not.toHaveAttribute('aria-valuetext', original!)
  await expect(trigger).not.toHaveAttribute('data-value', '#01a7f0')
  const hue = within(panel).getByRole('slider', { name: m.naseej__color_field__hue() })
  await expect(hue).toBeVisible()
  await expect(getComputedStyle(hue.parentElement!).backgroundImage).toContain('gradient')
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(trigger).toHaveFocus())
  await userEvent.click(canvas.getByRole('option', { name: '#893944' }))
  await expect(trigger).toHaveAttribute('data-value', '#893944')
  await expect(canvas.getByRole('option', { selected: true })).toHaveAccessibleName('#893944')
}}>
  {#snippet template()}
    <ColorField label={m.story__page__styles__text()} bind:value={color} {presets}/>
  {/snippet}
</Story>

<!-- A disabled field cannot open its popup. -->
<Story name="Disabled" play={async ({ canvas }) => {
  await expect(canvas.getByRole('button', { name: m.story__page__styles__background() })).toBeDisabled()
}}>
  {#snippet template()}
    <ColorField label={m.story__page__styles__background()} value="#fcf6de" disabled/>
  {/snippet}
</Story>

<!-- A reader can inspect a locked color without editing it. -->
<Story name="Read-only" play={async ({ canvas, canvasElement, userEvent }) => {
  const trigger = canvas.getByRole('button', { name: m.story__page__styles__text() })
  await userEvent.click(trigger)
  const code = await within(canvasElement.ownerDocument.body).findByRole('textbox', { name: m.naseej__color_field__hex() })
  await expect(code).toHaveAttribute('readonly')
  await userEvent.keyboard('{Escape}')
  await userEvent.click(canvas.getByRole('option', { name: '#893944' }))
  await expect(request).not.toHaveBeenCalled()
  await expect(trigger).toHaveAttribute('data-value', '#255a49')
}}>
  {#snippet template()}
    <ColorField label={m.story__page__styles__text()} value="#255a49" {presets} readOnly onValueChange={request}/>
  {/snippet}
</Story>

<!-- A rejected change leaves the current color selected until the caller confirms it. -->
<Story name="The caller confirms changes" play={async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole('option', { name: '#893944' }))
  await expect(request).toHaveBeenCalledWith('#893944')
  await expect(canvas.getByRole('option', { selected: true })).toHaveAccessibleName('#255a49')
}}>
  {#snippet template()}
    <ColorField label={m.story__page__styles__text()} value="#255a49" {presets} onValueChange={request}/>
  {/snippet}
</Story>
