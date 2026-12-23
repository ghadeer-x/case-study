/**
 * The motion of a drag: the other items slide while the order changes, and the dropped item settles in its place.
 * UI SDK moves the items in the draft order, but it does not animate them.
 *
 * Rules:
 * - With reduced motion, do not animate, as the `motion-safe:` classes of `drag.styles.ts` do. (drag.styles.ts)
 * - Use the fast motion duration of the tokens, so the drag feels direct. (src/styles/tokens.css)
 * - Read the copy before UI SDK removes it. A capture listener on the document runs before the UI SDK listener.
 *   (@ui-sdk/core pointer.js)
 */

import { flip } from "svelte/animate";
import { cubicOut } from "svelte/easing";
import { prefersReducedMotion } from "svelte/motion";

/** The fast motion duration, `--motion-duration-fast` in `tokens.css`. */
const DRAG_MOTION_MS = 150;

function duration(): number {
    if (prefersReducedMotion.current) return 0;
    return DRAG_MOTION_MS;
}

/**
 * Slides an item to its new place when the order changes. Put it with `animate:dragSlide` on the element directly
 * in a keyed `{#each}` block. A component cannot take `animate:`, so wrap the item part in an element.
 */
export function dragSlide(node: Element, rects: { from: DOMRect; to: DOMRect }) {
    return flip(node, rects, { duration: duration(), easing: cubicOut });
}

/**
 * Settles the dropped item: it slides from the copy that followed the pointer into its place. Call it from the
 * `pointerdown` handler of the handle, before the UI SDK handler. A press with no drag shows no copy, so it does
 * nothing.
 *
 * The drop place is the gap of the item, so the slide goes there. After Escape, the item goes back to its first
 * place. `dragSlide` on the wrapper then adds that distance.
 *
 * @param key The value of the item. `dragItemAttrs` writes it as `data-drag-item`. It must be unique in the page.
 */
export function settleOnDrop(down: PointerEvent, key: string): void {
    if (!(down.target instanceof Element) || down.button !== 0) return;
    const doc = down.target.ownerDocument;
    const settle = () => {
        doc.removeEventListener("pointerup", settle, true);
        doc.removeEventListener("pointercancel", settle, true);
        doc.removeEventListener("keydown", onEscape, true);
        const copy = doc.querySelector("[data-drag-preview]");
        // The item moves to a different list in a transfer, so the element of the press can be gone.
        const item = doc.querySelector(`[data-drag-item="${CSS.escape(key)}"]:not([data-drag-preview])`);
        if (!copy || !item || duration() === 0) return;
        const from = copy.getBoundingClientRect();
        const to = item.getBoundingClientRect();
        const start = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(1.02)`;
        item.animate([{ transform: start }, { transform: "none" }], { duration: duration(), easing: "ease-out" });
    };
    const onEscape = (event: KeyboardEvent) => {
        if (event.key === "Escape") settle();
    };
    doc.addEventListener("pointerup", settle, true);
    doc.addEventListener("pointercancel", settle, true);
    doc.addEventListener("keydown", onEscape, true);
}
