<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn } from 'storybook/test'
  import * as m from '../../../paraglide/messages.js'
  import ContentButton from './content_button.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Button/Content', component: ContentButton, tags: ['autodocs', '!dev'],
    args: { onclick: fn() },
  })
</script>

<!-- A result row has a translated label and a separate count. Enter activates it once. -->
<Story name="A reader opens a result" play={async ({canvas, userEvent, args}) => {
  const row = canvas.getByRole('button', { name: m.story__billing__invoice() })
  await userEvent.tab()
  await expect(row).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await expect(args.onclick).toHaveBeenCalledTimes(1)
}}>
  {#snippet template({ children: _children, ...args })}
    <ContentButton {...args}>
      <span>{m.story__billing__invoice()}</span>
      <bdi aria-hidden="true" class="ms-auto">24</bdi>
    </ContentButton>
  {/snippet}
</Story>

<!-- The original result stays visible when selection is disabled. -->
<Story name="Disabled" play={async ({canvas}) => {
  await expect(canvas.getByRole('button', { name: m.story__billing__paid() })).toBeDisabled()
}}>
  {#snippet template()}
    <ContentButton disabled>{m.story__billing__paid()}</ContentButton>
  {/snippet}
</Story>
