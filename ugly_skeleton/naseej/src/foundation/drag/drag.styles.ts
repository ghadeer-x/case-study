/**
 * The classes of the drag parts. They style the attributes that UI SDK `createReorder` and `createTransfer` give, so
 * each drag in the app looks the same.
 *
 * UI SDK does not style a drag. It only gives these attributes:
 * - `data-drag-preview` on the copy that follows the pointer. UI SDK clones the item, so the copy has the item classes.
 * - `data-dragging` on the item while a pointer drags it. The primitive writes it from `dragging(state, key)`.
 * - `data-moving` on the item while it is picked up, also with the keyboard. The primitive writes it from
 *   `moving(state, key)`.
 * - `data-drop-target` on the list that holds the item. UI SDK does not give it. The primitive writes it.
 *
 * Rules:
 * - Keep only class strings in this file. Do not put behavior in it. (component_usage.md)
 * - Do not animate `translate`. UI SDK moves the copy with `translate` on each frame, and a transition makes the copy
 *   come after the pointer. (@ui-sdk/core drag-preview.js)
 * - A hover uses the selected fill at half. (AGENTS.md)
 */

/** The motion of a drag. It is short, so the drag feels direct. With reduced motion, the change is immediate. */
const dragMotion = "motion-safe:duration-(--motion-duration-fast) motion-safe:ease-out";

/**
 * The classes of an item that the user can drag.
 *
 * - The source item becomes a gap at its drop place, so the user sees where the item goes.
 * - An item that the keyboard picked up gets a ring, because no copy follows it.
 * - The copy lifts with a shadow and a small scale, and it is slightly transparent. `starting:` gives the first
 *   frame, so the lift animates.
 */
export const dragItemClass = [
    "data-dragging:opacity-0",
    "data-moving:not-data-dragging:ring-2 data-moving:not-data-dragging:ring-ring",
    "data-drag-preview:scale-[1.02] data-drag-preview:opacity-90 data-drag-preview:shadow-lg data-drag-preview:cursor-grabbing",
    "data-drag-preview:starting:scale-100 data-drag-preview:starting:opacity-100 data-drag-preview:starting:shadow-none",
    `motion-safe:transition-[opacity,scale,box-shadow] ${dragMotion}`,
].join(" ");

/** The classes of a list that takes items. The list that holds the dragged item gets the selected fill at half. */
export const dropListClass = `rounded-md data-drop-target:bg-ui-selected/50 motion-safe:transition-colors ${dragMotion}`;

/** The classes of the handle that starts a drag. `touch-none` gives the touch input to the drag, not to the scroll. */
export const dragHandleClass = [
    "grid place-items-center rounded-md text-ui-muted outline-none",
    "touch-none cursor-grab active:cursor-grabbing hover:bg-ui-selected/50",
    "focus-visible:ring-2 focus-visible:ring-ring",
    "data-moving:bg-ui-selected data-moving:text-ui-primary",
].join(" ");

/** The size of the handle, the same as the `xs` and `sm` button sizes. */
export const dragHandleSizeClass = { sm: "size-8", xs: "size-6" } as const;
