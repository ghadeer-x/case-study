/**
 * The space around a menu panel, from the window edges. A menu can stay above the lower edge of a boundary element.
 *
 * Rules:
 * - Do not give the boundary to Floating UI as `collisionBoundary`. A menu opens from a trigger above the boundary,
 *   for example a breadcrumb above the main page. Floating UI then counts only the part of the menu inside the
 *   boundary, so the free height becomes the height of the boundary, not the space below the trigger. (Floating UI
 *   `size` middleware)
 * - Give the space below the boundary as the bottom padding from the window. The free height is then the space between
 *   the trigger and the lower edge of the boundary.
 *
 * @module
 */
import { menuCollisionPadding } from "./menu.styles.js";

/** The space between a menu panel and each window edge, in pixels. */
export type MenuPadding = {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
};

/**
 * The padding of a menu. With a boundary, the bottom padding is the space between the lower edge of the boundary and
 * the bottom of the window. The menu reads the boundary when it opens and when the window height changes.
 */
export function menuPadding(boundary: HTMLElement | null | undefined, windowHeight: number): MenuPadding {
    if (!boundary) return menuCollisionPadding;
    const bottom = Math.max(0, windowHeight - boundary.getBoundingClientRect().bottom);
    return { ...menuCollisionPadding, bottom };
}
