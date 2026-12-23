<!-- @component The frame of the table's dialogs: a title, one scrolling body and its actions. Closing changes nothing. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { dialogBackdropClass, dialogClass } from '../base/data_table.styles'
  import type { Translate } from '../labels'
  import { QuaternaryButton } from '../../button/index.js'
  import { CrossIcon } from '../../icon/index.js'
  import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '../../../vendor/ui_sdk/index'

  let { title, t, close, width, initialFocus, children, actions }: {
    /** Heading and accessible name. */ title: string
    /** Table texts. */ t: Translate
    /** Leave without applying. */ close: () => void
    /** Preferred width, such as `48rem`. */ width?: string
    /** Selector of the control that receives focus first. */ initialFocus?: string
    /** The body. */ children: Snippet
    /** Buttons at the end of the dialog. */ actions: Snippet
  } = $props()
</script>

<Dialog open onOpenChange={open => { if (!open) close() }}>
  <DialogBackdrop class={dialogBackdropClass}/>
  <DialogContent {initialFocus} finalFocus="none" class={dialogClass} style={width ? `--dialog-width:${width}` : undefined}>
    <header class="flex min-h-13 shrink-0 items-center gap-2 border-b border-border ps-5 pe-3">
      <DialogTitle class="min-w-0 flex-1 truncate text-base font-medium">{title}</DialogTitle>
      <QuaternaryButton size="sm" icon={CrossIcon} label={t('close')} onclick={close}/>
    </header>
    <div class="grid min-h-0 min-w-0 flex-1 content-start gap-5 overflow-auto overscroll-contain p-5">{@render children()}</div>
    <footer class="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">{@render actions()}</footer>
  </DialogContent>
</Dialog>
