<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, waitFor } from 'storybook/test'
  import * as m from '../../paraglide/messages.js'
  import { Input } from '../text_field/index.js'
  import Disclosure from './disclosure.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Disclosure', component: Disclosure, tags: ['autodocs', '!dev'],
  })
</script>

<!-- Closing a review hides the editor without losing the draft or moving focus. -->
<Story name="Keep a draft while collapsed" play={async ({canvas, userEvent}) => {
  const trigger = canvas.getByRole('button', { name: m.story__page__history__content() })
  const reason = canvas.getByRole('textbox', { name: m.story__page__history__reason() })
  await userEvent.type(reason, m.story__page__history__reason())
  await userEvent.tab({ shift: true })
  await expect(trigger).toHaveFocus()
  await userEvent.keyboard(' ')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await waitFor(() => expect(reason).not.toBeVisible())
  await userEvent.keyboard('{Enter}')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await waitFor(() => expect(reason).toBeVisible())
  await expect(reason).toHaveValue(m.story__page__history__reason())
}}>
  {#snippet template()}
    <Disclosure label={m.story__page__history__content()} open>
      <Input aria-label={m.story__page__history__reason()}/>
    </Disclosure>
  {/snippet}
</Story>
