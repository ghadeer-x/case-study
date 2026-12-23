/**
 * The classes of the edge lines of `Sidebar.Header` and `Sidebar.Footer`. Both lines have the same style.
 *
 * - The line is the shadcn sidebar separator: the hairline color of the sidebar border. It spans the full width of
 *   the panel, so `mx-0` replaces the registry `mx-2`.
 * - It is absolute, so it does not change the layout when it shows.
 * - It is hidden by default. The header and the footer show it at 35% opacity with a `group-has` class on the root,
 *   from the `data-at-y-start` and `data-at-y-end` attributes that the scroll area of `Sidebar.Content` sets.
 */
export const edgeLineClass = [
    "pointer-events-none absolute inset-x-0 mx-0 opacity-0",
    "motion-safe:transition-opacity motion-safe:duration-(--motion-duration-fast) motion-safe:ease-out",
].join(" ");
