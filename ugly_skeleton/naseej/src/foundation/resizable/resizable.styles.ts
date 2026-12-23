/**
 * The classes of the resizable parts.
 *
 * UI SDK gives the behavior and the layout of the group. The appearance of the handle is a a27 design from the user
 * (2026-12-10): a thin pill in the gap between two panes, with an elastic motion.
 *
 * - At rest, the pill has the hairline color of the borders, so it blends into the gap.
 * - On hover and on keyboard focus, it gets the full main accent color and grows a little.
 * - While the user drags it in the normal range, it keeps its hover length, also in a fast drag.
 * - Past a limit, the pointer goes on, and the pill moves only a little farther. It stretches from its middle to the
 *   two ends, more for a larger distance. When the pointer comes back, it shortens before the button comes up.
 * - On release, it contracts quickly to its rest length and fades back. The spring curve goes a little past the end
 *   value, so the stretch and the return feel elastic.
 *
 * Rules:
 * - The handle is a grid, not a flex box. (AGENTS.md)
 * - An indicator with no fill uses the hairline color at rest and the main accent (`primary`) on hover, focus, and
 *   drag. This is the default for an indicator, not an exception to the hover rule. (user, 2026-12-10)
 * - UI SDK gives a hit area of 10px, or 24px for touch, around the handle. Do not add a hit area. (UI SDK docs)
 */

/** The group. It fills its box, so give the box a size. */
export const resizableClass = "size-full";

/**
 * A panel. Its content fills it, and does not make the panel larger. The one track in each direction has a minimum of
 * 0, so a box in the panel gets the size of the panel and not the size of its content. An `auto` track grows with the
 * content, and the content then goes out of a box that has a border. (AGENTS.md, "use grid for layout")
 */
export const resizablePanelClass =
    "grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden";

/**
 * The handle: the gap between two panes, with the pill in its middle. The lengths of the pill are variables here, so the
 * design can change in one place:
 *
 * - `--grip-rest`: the length at rest.
 * - `--grip-active`: the length on hover, on focus, and while the user drags in the normal range.
 * - `--grip-max`: the length that the stretch past a limit goes near, but does not reach.
 * - `--grip-nudge`: how far the pill moves past the limit, at its full stretch.
 */
export const resizableHandleClass = [
    "group/handle relative grid place-items-center outline-none",
    "[--grip-rest:2.5rem] [--grip-active:2.875rem] [--grip-max:5.5rem] [--grip-nudge:0.375rem]",
    "data-[orientation=horizontal]:w-gutter data-[orientation=vertical]:h-gutter",
].join(" ");

/**
 * The pill. Its state follows the handle. The handle writes `--grip-stretch`, from 0 to 1, while the pointer is past a
 * limit. Then the length follows the pointer with no transition, and the pill grows from its middle.
 */
export const resizableGripClass = [
    "rounded-full bg-(--theme-color-border-hairline)",
    "[--grip-length:calc(var(--grip-active)+(var(--grip-max)-var(--grip-active))*var(--grip-stretch,0))]",
    "group-data-hovering/handle:bg-primary group-data-dragging/handle:bg-primary",
    "group-focus-visible/handle:bg-primary group-focus-visible/handle:ring-2 group-focus-visible/handle:ring-ring/50",
    // On release, the pill contracts quickly with a little overshoot, and fades back.
    "motion-safe:transition-[height,width,translate,background-color] motion-safe:duration-(--motion-duration-fast)",
    "motion-safe:ease-spring data-stretching:transition-[background-color]",
].join(" ");

/** The length of the pill in each state, along the handle line. A vertical group has a horizontal handle line. */
export const resizableGripSize = {
    horizontal: [
        "w-1 h-(--grip-rest)",
        "group-data-hovering/handle:h-(--grip-length) group-focus-visible/handle:h-(--grip-length)",
        "group-data-dragging/handle:h-(--grip-length)",
    ].join(" "),
    vertical: [
        "h-1 w-(--grip-rest)",
        "group-data-hovering/handle:w-(--grip-length) group-focus-visible/handle:w-(--grip-length)",
        "group-data-dragging/handle:w-(--grip-length)",
    ].join(" "),
} as const;
