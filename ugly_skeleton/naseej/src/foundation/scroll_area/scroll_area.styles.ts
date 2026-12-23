/**
 * The classes of the scroll area parts.
 *
 * Registry source: https://shadcn-svelte.com/registry/styles/maia/scroll-area.json, style `maia`, component
 * `scroll-area`, copied on 2026-12-07. The registry component imports `bits-ui`, so Naseej does not install it.
 * UI SDK gives the behavior, and these classes give the appearance.
 *
 * Naseej changes from the registry:
 * - The vertical scroll bar is `w-1.75`, not `w-2.5` with a transparent `border-l`. With `p-px`, the thumb is 5px
 *   (0.3125rem) wide, near the width of a thin native overlay scroll bar.
 * - The scroll bar has `opacity-0` and `data-visible:opacity-100`. Bits UI removes a hidden scroll bar. UI SDK keeps it
 *   and sets `data-visible`, as its docs tell.
 * - The thumb uses the `input` token, which is the default border color, at 75%. It uses the full token on hover.
 * - The scroll bar is a grid, not a flex box. (AGENTS.md) The thumb has no `flex-1`. UI SDK sets the length of the thumb.
 * - Each scroll bar spans its own axis. The horizontal fade marks the inline end of the viewport. (workbench/_index.md)
 * - The registry has no edge fade. `scrollAreaFadeClass` adds it.
 */

/** The root. The caller gives it a size. */
export const scrollAreaRootClass = "relative";

/** The native scroller. It fills the root. */
export const scrollAreaViewportClass =
    "size-full rounded-[inherit] outline-none transition-[color,box-shadow] focus-visible:outline-1 focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** The scroll bar. Its orientation sets the axis. */
export const scrollAreaScrollbarClass = [
    "grid touch-none select-none p-px data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.75 data-[orientation=horizontal]:h-1.75 data-[orientation=horizontal]:w-full",
    "opacity-0 data-visible:opacity-100",
    "motion-safe:transition-opacity motion-safe:duration-(--motion-duration-fast) motion-safe:ease-out",
].join(" ");

/** The thumb. */
export const scrollAreaThumbClass =
    "relative data-[orientation=vertical]:w-full data-[orientation=horizontal]:h-full rounded-full bg-input/75 hover:bg-input";

/** The horizontal viewport fades only at its far edge. UI SDK reports the hidden distance in logical order. */
export const horizontalFadeClass = [
    "[--scroll-area-overflow-x-end:inherit] [--fade-direction:90deg] [&:dir(rtl)]:[--fade-direction:270deg]",
    "[mask-image:linear-gradient(var(--fade-direction),black_calc(100%_-_min(1.5rem,var(--scroll-area-overflow-x-end,0px))),transparent_100%)]",
].join(" ");

/**
 * Fades the content at an edge where more content is out of view, so the content looks as if it goes away.
 *
 * UI SDK writes the scrolled distance at each edge to `--scroll-area-overflow-y-start` and
 * `--scroll-area-overflow-y-end` on the root, on each frame. The fade depth grows with that distance up to 1.5rem, so
 * an edge with no more content has no fade. UI SDK registers the two properties as not inherited, so the viewport
 * inherits them explicitly. The mask is on the viewport, so the thumb does not fade.
 */
export const scrollAreaFadeClass = [
    "[--scroll-area-overflow-y-start:inherit] [--scroll-area-overflow-y-end:inherit]",
    "[mask-image:linear-gradient(to_bottom,transparent_0,black_min(1.5rem,var(--scroll-area-overflow-y-start,0px)),black_calc(100%_-_min(1.5rem,var(--scroll-area-overflow-y-end,0px))),transparent_100%)]",
].join(" ");
