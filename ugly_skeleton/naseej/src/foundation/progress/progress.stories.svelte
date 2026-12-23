<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect } from 'storybook/test'
  import * as m from '../../paraglide/messages.js'
  import Progress from './progress.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Progress', component: Progress, tags: ['autodocs', '!dev'],
  })
</script>

<!-- A task reports how many items it has completed. -->
<Story name="Partial completion" play={async ({canvas}) => {
  const bar = canvas.getByRole('progressbar', { name: m.story__billing__loading() })
  await expect(bar).toHaveAttribute('aria-valuenow', '3')
  await expect(bar).toHaveAttribute('aria-valuemax', '4')
}}>
  {#snippet template()}
    <Progress aria-label={m.story__billing__loading()} value={3} max={4}/>
  {/snippet}
</Story>

<!-- An operation with no estimate does not report a measured value. -->
<Story name="Unknown duration" play={async ({canvas}) => {
  await expect(canvas.getByRole('progressbar', { name: m.story__billing__loading() })).not.toHaveAttribute('aria-valuenow')
}}>
  {#snippet template()}
    <Progress aria-label={m.story__billing__loading()}/>
  {/snippet}
</Story>
