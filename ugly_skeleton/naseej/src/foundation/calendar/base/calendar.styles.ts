/**
 * Maia calendar and popover, https://shadcn-svelte.com/registry/styles/maia, copied 2026-12-20.
 * Use UI SDK selection and motion states, logical spacing and touch-friendly cells.
 * @module
 */
export const popoverClass = 'z-50 grid w-max max-w-[calc(100vw-0.75rem)] max-h-(--available-height) content-start overflow-auto overscroll-contain rounded-2xl bg-popover p-2 text-sm text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-hidden motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0'
export const calendarDayClass = 'size-8 cursor-pointer rounded-full p-0 text-center align-middle text-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 data-today:font-semibold data-today:text-primary data-selected:bg-primary data-selected:text-primary-foreground data-outside-month:text-muted-foreground data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:w-[min(2.75rem,12vw)]'
