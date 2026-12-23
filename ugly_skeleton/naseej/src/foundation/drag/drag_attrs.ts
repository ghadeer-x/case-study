/**
 * The drag attributes that a primitive writes from the `attrs` of its slots. The classes in `drag.styles.ts` style
 * these attributes.
 *
 * Rules:
 * - Keep the functions pure. UI SDK runs `attrs` on the server and on each render. (@ui-sdk/core docs/core.md)
 * - Do not import a package here. A primitive in application code imports these functions. (AGENTS.md)
 */

/** The `data-*` attributes of a drag. An absent state is `undefined`, so the element has no attribute. */
export type DragAttrs = Readonly<Record<`data-${string}`, string | undefined>>;

function flag(on: boolean): "" | undefined {
    if (on) return "";
    return undefined;
}

/**
 * The attributes of an item. Give it the key of the item, and the results of `moving(state, key)` and
 * `dragging(state, key)` of `createReorder` or `createTransfer`. `settleOnDrop` finds the item by its key.
 */
export function dragItemAttrs(state: { key: string; moving: boolean; dragging: boolean }): DragAttrs {
    return { "data-drag-item": state.key, "data-dragging": flag(state.dragging), "data-moving": flag(state.moving) };
}

/** The attributes of the handle of an item. The handle shows that the keyboard picked up its item. */
export function dragHandleAttrs(state: { moving: boolean }): DragAttrs {
    return { "data-moving": flag(state.moving) };
}

/**
 * The attributes of a list. `target` is `true` while a pointer drags an item and the draft puts the item in this
 * list.
 */
export function dropListAttrs(state: { target: boolean }): DragAttrs {
    return { "data-drop-target": flag(state.target) };
}
