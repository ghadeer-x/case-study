<!--
@component
A panel anchored to the control that opened it. Escape goes back one level, then closes and returns focus to that control.
Pressing the control again closes the panel. Closing never applies unfinished work.
-->
<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte'
  import { popoverClass } from '../base/data_table.styles'
  import type { Translate } from '../labels'
  import { QuaternaryButton } from '../../button/index.js'
  import { ChevronEndIcon, CrossIcon } from '../../icon/index.js'
  import { Popover, PopoverContent } from '../../../vendor/ui_sdk/index'

  let { anchor, title, t, close, back, children }: {
    /** ID of the control that opened the panel. */ anchor: string
    /** Heading and accessible name. */ title: string
    /** Table texts. */ t: Translate
    /** Close without applying. */ close: () => void
    /** Return to the panel before this one. */ back?: () => void
    /** The controls. */ children: Snippet
  } = $props()
  const id = $props.id()
  let body = $state<HTMLElement>()

  /** Pressing the opener both leaves the panel and asks to close it. The opener alone answers that press. */
  const atOpener = (event?: Event) => [event?.target, event instanceof FocusEvent ? event.relatedTarget : undefined]
    .some(target => target instanceof Element && target.closest('#' + CSS.escape(anchor)))
  onMount(() => void tick().then(() => (body?.querySelector<HTMLElement>('[data-first]') ??
    body?.querySelector<HTMLElement>(':is(input:not([type=hidden]),button):not(:disabled)'))?.focus()))
</script>

<Popover open modal={false} onOpenChange={(open, details) => {
  if (open) return
  if (atOpener(details.event)) details.cancel()
  else if (back && details.reason === 'escape-key') {
    details.cancel()
    back()
  } else close()
}}>
  <PopoverContent anchor={'#' + anchor} finalFocus={'#' + anchor} data-panel align="end" sideOffset={6} initialFocus="none"
    aria-labelledby={id} class={[popoverClass, 'max-h-[min(32rem,80dvh)] w-[min(var(--panel-width,20rem),calc(100vw-1rem))] p-2']}>
    <div class="flex min-h-9 items-center gap-1">
      {#if back}<QuaternaryButton size="sm" icon={ChevronEndIcon} label={t('back')} class="ltr:[&_svg]:-scale-x-100" onclick={back}/>{/if}
      <h2 {id} class="min-w-0 flex-1 truncate px-2 font-medium">{title}</h2>
      <QuaternaryButton size="sm" icon={CrossIcon} label={t('close')} onclick={close}/>
    </div>
    <div bind:this={body} data-panel-body class="min-w-0">{@render children()}</div>
  </PopoverContent>
</Popover>
