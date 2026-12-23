<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn } from 'storybook/test'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'
  import * as m from '../../paraglide/messages.js'
  import CheckField from './check_field.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Checkbox/Check field', component: CheckField, tags: ['autodocs', '!dev'],
  })
  const change = fn()
</script>

<script lang="ts">
  let enabled = $state(false)
</script>

<!-- The reader includes similar meanings with Space and clears the choice with its label. -->
<Story name="A search option follows its label" play={async ({canvas, userEvent}) => {
  const label = m.story__knowledge__find__hybrid()
  const field = canvas.getByRole('checkbox', { name: label })
  const form = field.closest('form')
  if (!form) throw new Error('Missing search form')
  await expect(getComputedStyle(field).direction).toBe(getTextDirection(getLocale()))
  await expect(field).not.toBeChecked()
  await userEvent.tab()
  await expect(field).toHaveFocus()
  await userEvent.keyboard(' ')
  await expect(field).toBeChecked()
  await expect(new FormData(form).get('match')).toBe('semantic')
  await userEvent.click(canvas.getByText(label))
  await expect(field).not.toBeChecked()
  await expect(new FormData(form).has('match')).toBe(false)
}}>
  {#snippet template()}
    <form>
      <label class="inline-flex min-h-11 items-center gap-2">
        <CheckField name="match" value="semantic" bind:checked={enabled}/>
        <span>{m.story__knowledge__find__hybrid()}</span>
      </label>
    </form>
  {/snippet}
</Story>

<!-- A partly selected page asks for every row on the next activation. -->
<Story name="Select the remaining rows" play={async ({canvas, userEvent}) => {
  const field = canvas.getByRole('checkbox', { name: m.story__database__table__selectPage() })
  await expect(field).toHaveAttribute('aria-checked', 'mixed')
  await userEvent.click(field)
  await expect(change).toHaveBeenCalledExactlyOnceWith(true, expect.anything())
}}>
  {#snippet template()}
    <CheckField aria-label={m.story__database__table__selectPage()} checked="indeterminate" onCheckedChange={change}/>
  {/snippet}
</Story>

<!-- A locked option still shows the saved choice. -->
<Story name="Locked selection" play={async ({canvas}) => {
  const field = canvas.getByRole('checkbox', { name: m.story__knowledge__find__hybrid() })
  await expect(field).toBeChecked()
  await expect(field).toBeDisabled()
}}>
  {#snippet template()}
    <CheckField aria-label={m.story__knowledge__find__hybrid()} disabled checked/>
  {/snippet}
</Story>
