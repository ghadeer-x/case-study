<!--
@component
The handle that starts a drag of one item. A pointer drag and the keyboard both start at the handle. The rest of the
item stays available for a click and for the scroll.

The handle has no behavior of its own. A UI SDK primitive gives the behavior, and the handle shows it. Render the
handle in the `render` snippet of the handle part, and give it the props of the snippet.

To add a drag to a component:

1. In the `.primitive.ts` file, call `createReorder` (one list) or `createTransfer` (items between lists) from
   `@ui-sdk/core` in `api`.
2. Give the handle slot `pointerdown` and `keydown` handlers that call the same functions of `createReorder` or
   `createTransfer`, and `attrs` with `dragHandleAttrs`. In `pointerdown`, call `settleOnDrop(event, key)` first, so
   the dropped item settles in its place. If the items are wide, wrap the UI SDK handler in `dragFromLeadingEdge`,
   so a neighbor moves aside when the item covers half of it, not when the pointer passes its middle.
3. Give the item slot `bind` with `bind` or `bindItem`, and `attrs` with `dragItemAttrs`. Give a list slot
   `bindList`, and `attrs` with `dropListAttrs`.
4. In the `.svelte` file, put `dragItemClass` on each item and `dropListClass` on each list. Render this handle in
   the handle part.
5. To make the other items slide, wrap each item part in an element with `animate:dragSlide`. It must be the only
   element in the keyed `{#each}`. A `<ul>` can contain only `<li>`, so a list of `<li>` parts does not slide.
6. Commit the move only in the `set` callback, on drop. Give the same move to the keyboard and to an agent.

Example: `src/application/workbench/presentation/library/space_board/`.

Rules:
- Only the primitive handles the pointer and the keys. Do not add a handler here. (component_usage.md)
- Do not show a tooltip. It covers the item while the user drags it. (drag_handle.stories.svelte)
-->
<script lang="ts">
import { ContentButton } from '../button/index.js'
import type { HTMLButtonAttributes } from "svelte/elements";
import { dragHandleClass, dragHandleSizeClass } from "./drag.styles.js";
import { MoveIcon } from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

let {
    label,
    size = "sm",
    class: partClass,
    ...attributes
}: Omit<HTMLButtonAttributes, "class" | "children" | "aria-label" | "type"> & {
    /** The translated accessible name, for example `m.library_drag({ title })`. Tell which item the handle moves. */
    label: string;
    /** The size of the handle: `xs` 1.5rem for a dense list, `sm` 2rem (the default) for a card. */
    size?: keyof typeof dragHandleSizeClass;
    /** @ignore The classes that the primitive part gives. Application code does not set them. */
    class?: HTMLButtonAttributes["class"];
} = $props();
</script>

<ContentButton
    {...attributes}
    type="button"
    aria-label={label}
    class={cn(dragHandleClass, dragHandleSizeClass[size], partClass)}
>
    <MoveIcon />
</ContentButton>
