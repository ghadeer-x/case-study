<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn } from 'storybook/test'
  import * as m from '../../paraglide/messages.js'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'
  import FileField from './file_field.svelte'

  const { Story } = defineMeta({
    title: 'Naseej/Foundation/File field', component: FileField, tags: ['autodocs', '!dev'],
  })
  const read = fn()
  const refuse = fn()
</script>

<script lang="ts">
  let fileName = $state<string>()
</script>

<!-- A reader can choose the same file again after editing it on disk. -->
<Story name="Read the same file again" play={async ({ canvas, canvasElement, userEvent }) => {
  const trigger = canvas.getByRole('button', { name: m.story__page__editor__chooseFile() })
  await expect(getComputedStyle(trigger).direction).toBe(getTextDirection(getLocale()))
  await userEvent.tab()
  await expect(trigger).toHaveFocus()
  const input = canvasElement.querySelector<HTMLInputElement>('input[type=file]')!
  await expect(input).toHaveAttribute('aria-hidden', 'true')
  await expect(input).toHaveAttribute('tabindex', '-1')
  const file = new File(['= Notes'], 'Notes · ملاحظات.adoc', { type: 'text/plain' })
  for (const count of [1, 2]) {
    // The operating system returns a FileList to the input after a keyboard activation.
    input.addEventListener('click', event => {
      event.preventDefault()
      const selection = new DataTransfer()
      selection.items.add(file)
      input.files = selection.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }, { once: true })
    await userEvent.keyboard('{Enter}')
    await expect(read).toHaveBeenCalledTimes(count)
    await expect(read).toHaveBeenLastCalledWith(file)
    await expect(input.files).toHaveLength(0)
  }
  await expect(canvas.getByText(file.name)).toBeVisible()
  await expect(refuse).not.toHaveBeenCalled()
}}>
  {#snippet template()}
    <FileField label={m.story__page__editor__chooseFile()} accept=".adoc,text/plain" {fileName}
      onFile={file => { fileName = file.name; read(file) }} onReject={refuse}/>
  {/snippet}
</Story>

<!-- A file dropped on the PDF target reaches the same reader as a picked file. -->
<Story name="Drop a PDF" play={async ({ canvas, canvasElement }) => {
  const zone = canvasElement.querySelector<HTMLElement>('[data-slot=file-input-dropzone]')!
  await expect(canvas.getByRole('button', { name: m.story__document_import__choose() })).toHaveAccessibleDescription(m.story__document_import__drop())
  const file = new File(['sample'], 'اتفاقية.pdf', { type: 'application/pdf' })
  const other = new File(['sample'], 'notes.txt', { type: 'text/plain' })
  for (const item of [other, file]) {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(item)
    zone.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }))
  }
  await expect(refuse).toHaveBeenCalledExactlyOnceWith(other)
  await expect(read).toHaveBeenCalledExactlyOnceWith(file)
}}>
  {#snippet template()}
    <FileField label={m.story__document_import__choose()} dropHint={m.story__document_import__drop()}
      accept="application/pdf,.pdf" onFile={read} onReject={refuse}/>
  {/snippet}
</Story>

<!-- A save keeps the filename visible and disables the picker. -->
<Story name="Saving a file" play={async ({ canvas }) => {
  await expect(canvas.getByRole('button', { name: m.story__page__editor__chooseFile() })).toBeDisabled()
  await expect(canvas.getByText('ملاحظات.adoc')).toBeVisible()
}}>
  {#snippet template()}
    <FileField label={m.story__page__editor__chooseFile()} accept=".adoc" disabled fileName="ملاحظات.adoc"
      onFile={read} onReject={refuse}/>
  {/snippet}
</Story>
