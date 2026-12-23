/**
 * Starts a pointer drag that finds the drop place from the leading edge of the dragged item, not from the pointer.
 * The leading edge is the edge on the side that the item moves to. A neighbor moves aside when the item covers half
 * of it, also if the handle is at one edge of the item.
 *
 * UI SDK does not give this. `createReorder` and `createTransfer` compare the pointer with the middle of each other
 * item, and they have no option for a different point. So this function gives UI SDK moved pointer positions:
 * - Before the drag starts, the position moves to the center of the item. The click threshold of UI SDK stays the
 *   same.
 * - After the drag starts, the position also moves half of the item to the side that the item moves to. The hit test
 *   and the edge scroll then read the leading edge.
 * - The edge changes only after the item moves `EDGE_SWITCH_PX` in the other direction, so a small hand movement does
 *   not undo a move.
 * - UI SDK puts its copy at the moved position. After each UI SDK frame, this function puts the copy back under the
 *   pointer.
 *
 * Rules:
 * - Keep all other drag behavior in UI SDK: the threshold, the copy, Escape, and the swallowed click.
 *   (component_usage.md)
 * - Move only `pointermove` events. UI SDK reads only the pointer ID of `pointerup` and `pointercancel`.
 *   (@ui-sdk/core pointer.js)
 * - Request the copy frame after the UI SDK frame. The browser runs frame callbacks in the order of the requests.
 *   (@ui-sdk/core pointer.js)
 */

/** The events that this module sends. Its own listener lets them go to UI SDK. */
const moved = new WeakSet<Event>();

/** How far, in CSS pixels, the item moves in the other direction before its leading edge changes side. */
const EDGE_SWITCH_PX = 8;

type Axis = { readonly half: number; side: number; travel: number };

function shift(event: PointerEvent, clientX: number, clientY: number): PointerEvent {
    const copy = new PointerEvent(event.type, {
        bubbles: true,
        button: event.button,
        buttons: event.buttons,
        cancelable: true,
        clientX,
        clientY,
        composed: true,
        isPrimary: event.isPrimary,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
    });
    moved.add(copy);
    return copy;
}

/** Adds a movement to an axis. The axis changes its side only after `EDGE_SWITCH_PX` in one direction. */
function steer(axis: Axis, delta: number): void {
    const direction = Math.sign(delta);
    if (direction === 0) return;
    if (direction !== Math.sign(axis.travel)) axis.travel = 0;
    axis.travel += delta;
    if (Math.abs(axis.travel) >= EDGE_SWITCH_PX) axis.side = direction;
}

/**
 * Starts a drag from the leading edge of the item. Call it from the `pointerdown` handler of the handle, in place of
 * the UI SDK handler, and give it that handler: `dragFromLeadingEdge(event, (down) => api.reorder.pointerdown(down, key))`.
 *
 * The item is the closest element with `data-drag-item`. If the handle is not in an item, the drag reads the pointer.
 */
export function dragFromLeadingEdge(down: PointerEvent, start: (down: PointerEvent) => void): void {
    const item = down.target instanceof Element && down.target.closest("[data-drag-item]");
    if (!item || down.button !== 0) {
        start(down);
        return;
    }
    const doc = item.ownerDocument;
    const view = doc.defaultView ?? window;
    const box = item.getBoundingClientRect();
    const centerX = box.left + box.width / 2 - down.clientX;
    const centerY = box.top + box.height / 2 - down.clientY;
    const horizontal: Axis = { half: box.width / 2, side: 0, travel: 0 };
    const vertical: Axis = { half: box.height / 2, side: 0, travel: 0 };
    const last = { x: down.clientX, y: down.clientY };
    let frame = 0;
    const placeCopy = () => {
        frame = 0;
        const copy = doc.querySelector<HTMLElement>("[data-drag-preview]");
        if (copy) copy.style.translate = `${last.x - down.clientX}px ${last.y - down.clientY}px`;
    };
    // A capture listener on the document runs first. It stops the real move and sends the moved copy in its place.
    const onMove = (event: PointerEvent) => {
        if (moved.has(event) || event.pointerId !== down.pointerId) return;
        event.stopPropagation();
        steer(horizontal, event.clientX - last.x);
        steer(vertical, event.clientY - last.y);
        last.x = event.clientX;
        last.y = event.clientY;
        const started = doc.querySelector("[data-drag-preview]") !== null;
        const edgeX = Number(started) * horizontal.side * horizontal.half;
        const edgeY = Number(started) * vertical.side * vertical.half;
        const target = event.target ?? doc;
        target.dispatchEvent(shift(event, event.clientX + centerX + edgeX, event.clientY + centerY + edgeY));
        if (started && !frame) frame = view.requestAnimationFrame(placeCopy);
    };
    const stop = (event: PointerEvent) => {
        if (event.pointerId !== down.pointerId) return;
        if (frame) view.cancelAnimationFrame(frame);
        doc.removeEventListener("pointermove", onMove, true);
        doc.removeEventListener("pointerup", stop, true);
        doc.removeEventListener("pointercancel", stop, true);
    };
    doc.addEventListener("pointermove", onMove, true);
    doc.addEventListener("pointerup", stop, true);
    doc.addEventListener("pointercancel", stop, true);
    start(shift(down, down.clientX + centerX, down.clientY + centerY));
}
