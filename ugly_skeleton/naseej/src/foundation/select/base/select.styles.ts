/**
 * Maia Select, https://shadcn-svelte.com/registry/styles/maia/select.json, copied 2026-12-22.
 * UI SDK supplies positioning, available space and interaction states. Logical padding places the
 * check at the end in both directions. Long options wrap. Touch rows are at least 44px high.
 * Respect reduced motion and leave exit visibility to UI SDK.
 * @module
 */
import { tv } from '../../../vendor/cn/index.js'

export const selectStyles = tv({
  slots: {
    trigger: [
      'flex h-9 w-fit max-w-full min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-4xl border border-input bg-input/30 px-3 py-2 text-start text-sm whitespace-nowrap outline-none transition-colors dark:hover:bg-input/50',
      'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-open:border-ring data-placeholder:text-muted-foreground',
      'aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
      'disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 rtl:text-base [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground',
    ],
    value: 'min-w-0 truncate [unicode-bidi:isolate]',
    content: [
      'z-50 max-h-[min(20rem,var(--available-height))] min-w-[min(var(--available-width),max(9rem,var(--anchor-width)))] max-w-[min(var(--available-width),max(24rem,var(--anchor-width)))] overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl bg-popover p-1 text-popover-foreground shadow-2xl ring-1 ring-foreground/5 outline-none',
      'motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:zoom-in-95 motion-safe:duration-100 motion-safe:data-[side=bottom]:slide-in-from-top-2 motion-safe:data-[side=top]:slide-in-from-bottom-2',
    ],
    item: [
      'relative flex w-full cursor-default items-center gap-2.5 rounded-xl py-2 ps-3 pe-8 text-start text-sm wrap-anywhere outline-hidden select-none rtl:text-base pointer-coarse:min-h-11',
      'data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
    ],
    indicator: 'pointer-events-none absolute end-2 flex size-4 items-center justify-center [&_svg]:size-4',
  },
})
