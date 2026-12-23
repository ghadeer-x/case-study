/**
 * Maia progress, https://shadcn-svelte.com/registry/styles/maia/progress.json, copied 2026-12-20.
 * UI SDK applies the measured width. Follow the reading direction and reduce motion when requested.
 * @module
 */
export const track = 'h-2 w-full overflow-hidden rounded-4xl bg-muted'
export const indicator = 'h-full bg-primary motion-safe:transition-[width] data-indeterminate:w-1/3 motion-safe:data-indeterminate:animate-pulse'
