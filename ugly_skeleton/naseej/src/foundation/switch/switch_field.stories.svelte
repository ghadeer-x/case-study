<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect } from 'storybook/test'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'
  import * as m from '../../paraglide/messages.js'
  import SwitchField from './switch_field.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Switch/Switch field', component: SwitchField, tags: ['autodocs', '!dev'],
  })
</script>

<script lang="ts">
  let enabled = $state(false)
</script>

<!-- An unlocked setting accepts both the keyboard and a press on its label. -->
<Story name="A reader changes text wrapping" play={async ({ canvas, userEvent }) => {
  const label = m.story__database__table__wrapText()
  const field = canvas.getByRole('switch', { name: label })
  await expect(getComputedStyle(field).direction).toBe(getTextDirection(getLocale()))
  await expect(field).not.toBeChecked()
  await userEvent.tab()
  await expect(field).toHaveFocus()
  await userEvent.keyboard(' ')
  await expect(field).toBeChecked()
  await userEvent.click(canvas.getByText(label))
  await expect(field).not.toBeChecked()
}}>
  {#snippet template()}
    <label class="inline-flex min-h-11 items-center gap-3">
      <SwitchField bind:checked={enabled}/>
      <span>{m.story__database__table__wrapText()}</span>
    </label>
  {/snippet}
</Story>

<!-- A locked setting shows the saved state. -->
<Story name="Locked setting" play={async ({ canvas }) => {
  const field = canvas.getByRole('switch', { name: m.story__database__table__wrapText() })
  await expect(field).toBeChecked()
  await expect(field).toBeDisabled()
}}>
  {#snippet template()}
    <SwitchField aria-label={m.story__database__table__wrapText()} disabled checked/>
  {/snippet}
</Story>
