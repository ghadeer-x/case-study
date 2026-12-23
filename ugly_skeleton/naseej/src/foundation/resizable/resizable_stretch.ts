/**
 * The stretch of a resize handle past a limit. UI SDK stops the handle at a limit, but it does not tell how far the
 * pointer went past it. This module measures that distance from the handle element and its ARIA values.
 *
 * Rules:
 * - Stretch only at a limit, in the direction of that limit. In the normal range, the handle follows the pointer, so a
 *   fast drag does not stretch the pill. (workbench/_index.md)
 * - Use the rubber-band curve: fast at first, then slower toward its maximum. (user, 2026-12-10)
 * - Do not stretch toward a closed pane. The limit of a collapsible pane is its close, not a stop. Only a pane that
 *   cannot close, for example the main page, stops the handle with a stretch. (user, 2026-12-10)
 *
 * @module
 */

/** The pointer distance in pixels past the limit that gives half of the maximum stretch. */
const HALF_STRETCH_DISTANCE = 80;

/** The axis of the drag, and the distance from the pointer to the middle of the handle when the drag starts. */
export type StretchStart = { readonly axis: "x" | "y"; readonly grab: number };

/** The amount of stretch from 0 to 1, and the side of the limit: -1 is left or up, 1 is right or down. */
export type Stretch = { readonly amount: number; readonly side: -1 | 0 | 1 };

export const NO_STRETCH: Stretch = { amount: 0, side: 0 };

/** The position of a point on the axis. */
function along(axis: "x" | "y", point: { readonly x: number; readonly y: number }): number {
    if (axis === "x") return point.x;
    return point.y;
}

function middle(rect: DOMRect, axis: "x" | "y"): number {
    return along(axis, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
}

function sideOf(value: number): -1 | 0 | 1 {
    if (value < 0) return -1;
    if (value > 0) return 1;
    return 0;
}

/** Starts a measurement when the user presses the handle. */
export function startStretch(handle: HTMLElement, event: PointerEvent): StretchStart {
    let axis: "x" | "y" = "x";
    if (handle.dataset.orientation === "vertical") axis = "y";
    const pointer = along(axis, { x: event.clientX, y: event.clientY });
    return { axis, grab: pointer - middle(handle.getBoundingClientRect(), axis) };
}

/**
 * Finds the stretch for the current pointer position.
 *
 * The handle is at a limit when the size of the panel before it is at its minimum or its maximum. At the minimum, the
 * pointer can go past the limit only into the panel before the handle. At the maximum, only into the panel after it.
 * If the panel in that direction is closed, the handle is at its close, not at a stop, so it does not stretch.
 */
export function measureStretch(
    handle: HTMLElement,
    start: StretchStart,
    pointer: { readonly x: number; readonly y: number },
): Stretch {
    const size = Number(handle.getAttribute("aria-valuenow"));
    const atMinimum = size <= Number(handle.getAttribute("aria-valuemin"));
    const atMaximum = size >= Number(handle.getAttribute("aria-valuemax"));
    if (!atMinimum && !atMaximum) return NO_STRETCH;
    const beforeId = handle.getAttribute("aria-controls");
    if (!beforeId) return NO_STRETCH;
    const before = document.querySelector(`#${CSS.escape(beforeId)}`);
    if (!before) return NO_STRETCH;
    const center = middle(handle.getBoundingClientRect(), start.axis);
    // The panel before the handle is on its left or top side, or on its right side in right-to-left text.
    const beforeSide = sideOf(middle(before.getBoundingClientRect(), start.axis) - center);
    const wanted = along(start.axis, pointer) - start.grab - center;
    const side = sideOf(wanted);
    const pastLimit = (atMinimum && side === beforeSide) || (atMaximum && side === -beforeSide);
    if (!pastLimit || side === 0) return NO_STRETCH;
    let limitPanel = handle.nextElementSibling;
    if (atMinimum && side === beforeSide) limitPanel = before;
    if (limitPanel instanceof HTMLElement && limitPanel.dataset.collapsed !== undefined) return NO_STRETCH;
    return { amount: 1 - 1 / (Math.abs(wanted) / HALF_STRETCH_DISTANCE + 1), side };
}

// cspell:words valuenow valuemin valuemax
