/**
 * The classes of the menu panel. Both variants use them, so the two variants look the same.
 * `cn` merges these classes after the registry classes, so they replace the registry width, radius, padding, and ring.
 */
export const menuContentClass =
    "grid w-max min-w-40 max-w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-md border border-ui-hairline bg-ui-canvas p-1 text-ui-primary shadow-md ring-0";

/**
 * The space between the menu panel and the window edges, in pixels. The bottom has no space here, because the scroller
 * keeps 84px there. Floating UI takes only numbers, and the gutter is a CSS length. A menu with a boundary
 * replaces the bottom value. (menu_boundary.ts)
 */
export const menuCollisionPadding = { bottom: 0, left: 8, right: 8, top: 8 } as const;

/**
 * The classes of the scroller in the menu panel.
 *
 * - Bits UI writes the free height below the trigger to `--bits-floating-available-height`, and changes it when the
 *   window changes size. The lower edge is the window bottom, or the lower edge of the boundary that the caller gives.
 *   A taller window or boundary shows more rows, and a shorter one shows fewer rows.
 * - The scroller takes that height, less 84px and the padding and the border of the panel. So the menu ends 84px above
 *   the lower edge, and it does not reach to the edge. The user chose this fixed value. (user decision, 2026-12-11)
 * - `overscroll-contain` keeps a scroll at the end of the list in the list, so the page does not move.
 */
export const menuViewportClass =
    "max-h-[calc(var(--bits-floating-available-height)-84px-0.5rem-2px)] overscroll-contain";

/** The classes of the box around the rows. The rows keep their height, and the box scrolls. */
export const menuRowsClass = "grid content-start";

/**
 * The classes of one link. Only a27 tokens set the colors, so each space theme changes them.
 * The link to the current location has the selected fill. A link under the pointer or the keyboard has half of it.
 * The `focus:` classes replace the `accent` focus colors of the registry dropdown item.
 */
export const menuItemClass =
    "grid cursor-pointer grid-cols-1 items-center rounded-sm px-2 py-1.5 text-start outline-hidden hover:bg-ui-selected/50 focus-visible:bg-ui-selected/50 data-highlighted:bg-ui-selected/50 focus:bg-ui-selected/50 focus:text-inherit not-data-[variant=destructive]:focus:**:text-inherit aria-[current=page]:bg-ui-selected text-xs";
