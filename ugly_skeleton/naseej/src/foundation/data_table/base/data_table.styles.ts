/**
 * The classes of the table parts.
 *
 * Registry source: https://shadcn-svelte.com/registry/styles/maia, components `table` and `popover`,
 * copied on 2026-12-20. The registry components bring Bits UI behavior or their own
 * scroll container. UI SDK gives the behavior here, and these classes give the appearance.
 *
 * Naseej changes from the registry:
 * - Physical sides are logical, so the table mirrors in Arabic.
 * - Cells carry no padding of their own. The content does, so an open editor covers the whole cell.
 * - `table-layout: fixed` and separate borders keep widths exact and sticky cells opaque.
 * - State names follow UI SDK: `data-checked`, `data-selected`, `data-highlighted`.
 */
import { cn } from '../../../vendor/shadcn/utils.js'

export const tableClass = 'w-full table-fixed border-separate border-spacing-0 text-[0.9375rem] leading-5 outline-none rtl:text-base'

const cell = 'relative h-11 border-b border-page-ink/15 p-0 align-middle outline-none group-data-[density=compact]/grid:h-8'
const focused = 'focus:outline-2 focus:-outline-offset-2 focus:outline-ring'
const pinned = 'sticky z-10 bg-page'

export function headClass(isPinned: boolean) {
  return cn(cell, focused, 'group/head sticky top-0 z-20 h-10 border-page-ink/25 bg-page text-start text-sm font-medium text-page-secondary rtl:text-base',
    'data-column:hover:bg-page-muted has-[[aria-expanded=true]]:bg-page-ink/10 has-[[aria-expanded=true]]:text-page-ink', isPinned && 'z-30')
}

export function cellClass(isPinned: boolean) {
  return cn(cell, isPinned && pinned,
    'group/cell group-data-dividers/grid:[&[data-column]]:border-e group-hover/row:bg-page-muted group-data-[state=selected]/row:bg-accent data-active:z-20 data-selected:bg-accent',
    // The ring of the focused cell and the outline of a range. An outline on the cell would sit below its content.
    // UI SDK names the edges by column order, so left is the logical start.
    'after:pointer-events-none after:absolute after:inset-0 after:border-0 after:border-ring focus:after:border-2',
    '[&[data-range-edge~=top]]:after:border-t-2 [&[data-range-edge~=bottom]]:after:border-b-2',
    '[&[data-range-edge~=left]]:after:border-s-2 [&[data-range-edge~=right]]:after:border-e-2')
}

export function footClass(isPinned: boolean) {
  return cn(cell, 'sticky bottom-0 z-20 h-9 border-b-0 bg-page px-3 text-xs font-medium', isPinned && 'z-30')
}

/** The content of a cell. The active cell shows its whole value above its neighbors, also on touch. */
export function contentClass(numeric: boolean, wrap: boolean) {
  return cn('block px-3 py-1.5', numeric && 'text-end tabular-nums', wrap ? 'wrap-anywhere whitespace-pre-wrap' : cn('truncate',
    'group-data-active/cell:absolute group-data-active/cell:inset-x-0 group-data-active/cell:top-1/2 group-data-active/cell:min-h-full',
    'group-data-active/cell:max-h-48 group-data-active/cell:-translate-y-1/2 group-data-active/cell:overflow-auto',
    'group-data-active/cell:grid group-data-active/cell:content-center group-data-active/cell:bg-inherit group-data-active/cell:shadow-sm',
    'group-data-active/cell:wrap-anywhere group-data-active/cell:whitespace-pre-wrap',
    numeric ? 'group-data-active/cell:justify-items-end' : 'group-data-active/cell:justify-items-start'))
}

export const popoverClass = 'z-40 grid w-max max-w-[calc(100vw-1rem)] content-start overflow-auto overscroll-contain rounded-xl border border-page-ink/20 bg-page p-1.5 text-sm text-page-ink shadow-lg shadow-black/10 outline-hidden motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0'
export const menuItemClass = 'flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-start text-[0.9375rem] leading-5 outline-hidden select-none data-highlighted:bg-page-muted data-disabled:cursor-default data-disabled:opacity-50 data-destructive:text-destructive rtl:text-base pointer-coarse:min-h-11 [&_svg]:size-[1.125rem] [&_svg]:shrink-0'
export const separatorClass = 'mx-1.5 my-1 h-px bg-page-ink/15'

export const labelClass = 'grid min-w-0 gap-1.5 text-sm font-medium'

// Maia radio-group, copied 2026-12-22. UI SDK provides the state attributes and the indicator.
export const radioClass = 'relative grid size-4 shrink-0 cursor-pointer place-items-center rounded-full border border-input outline-none dark:bg-input/30 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:data-checked:bg-primary focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'
export const radioIndicatorClass = 'size-2 rounded-full bg-primary-foreground'

export const dialogBackdropClass = 'fixed inset-0 z-50 bg-black/25 motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0'
export const dialogClass = 'fixed inset-0 z-50 m-auto flex h-fit max-h-[90dvh] w-[min(var(--dialog-width,32rem),calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background text-sm text-foreground shadow-2xl outline-none motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0'
