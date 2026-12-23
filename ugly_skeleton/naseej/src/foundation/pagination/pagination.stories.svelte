<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn } from 'storybook/test'
  import { getLocale } from '../../paraglide/runtime.js'
  import * as m from '../../paraglide/messages.js'
  import Pagination from './pagination.svelte'

  const { Story } = defineMeta({
    title:'Naseej/Foundation/Pagination', component:Pagination, tags:['autodocs','!dev'],
  })
  const previous = fn()
  const next = fn()
  const resize = fn()
</script>

<!-- A result spanning three pages with a choice of page size. -->
<Story name="The reader advances from the first page" play={async ({canvas,userEvent})=>{
  await expect(canvas.getByRole('button',{name:m.pagination__previous()})).toBeDisabled()
  await expect(canvas.getByRole('status')).toHaveTextContent('237')
  await userEvent.click(canvas.getByRole('button',{name:m.pagination__next()}))
  await expect(next).toHaveBeenCalledTimes(1)
}}>
  {#snippet template()}<Pagination locale={getLocale()} offset={0} count={100} limit={100} total={237} {previous} {next} {resize}/>{/snippet}
</Story>

<!-- A compact view without the page size control. -->
<Story name="Last page" play={async ({canvas,userEvent})=>{
  await expect(canvas.getByRole('button',{name:m.pagination__next()})).toBeDisabled()
  await expect(canvas.getByRole('status')).toHaveTextContent('201')
  await userEvent.click(canvas.getByRole('button',{name:m.pagination__previous()}))
  await expect(previous).toHaveBeenCalledTimes(1)
}}>
  {#snippet template()}<Pagination locale={getLocale()} offset={200} count={37} limit={100} total={237} {previous} {next}/>{/snippet}
</Story>

<!-- During a refresh, inactive controls prevent a second request. -->
<Story name="Loading">
  {#snippet template()}<Pagination locale={getLocale()} busy offset={100} count={100} limit={100} total={237} {previous} {next} {resize}/>{/snippet}
</Story>

<!-- Search can return no matching records. -->
<Story name="Empty">
  {#snippet template()}<Pagination locale={getLocale()} offset={0} count={0} limit={100} total={0} {previous} {next} {resize}/>{/snippet}
</Story>
