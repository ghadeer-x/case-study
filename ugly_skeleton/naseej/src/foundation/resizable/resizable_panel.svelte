<!--
@component
One panel of a `Resizable` group. Its content fills it.

Give a panel a `defaultSize`, a `minSize`, and a `maxSize`, as a percentage or with a unit, for example `30` or
`"240px"`. A panel with no `defaultSize` gets a part of the remaining space. Set `collapsible` to let the user close the
panel with a drag, Enter, or a double-click on its handle. At a `collapsedSize` of 0, its content leaves the tab order.

Give the panel an `id` if a controller or a saved layout must find it.

Put the padding, the border, and the background on a box in the panel, not on the panel. Padding and a border on the
panel stay when it closes, so a closed panel would not get a size of 0, and its handle would not reach the edge.

Rules:
- Import UI SDK only through the adapter in `vendor/ui_sdk`. (AGENTS.md)
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import type { ClassValue } from "svelte/elements";
import { resizablePanelClass } from "./resizable.styles.js";
import { cn } from "../../vendor/shadcn/utils.js";
import { ResizablePanel } from "../../vendor/ui_sdk/index.js";

let {
    class: className,
    ...attributes
}: Omit<ComponentProps<typeof ResizablePanel>, "class"> & {
    /** The classes of the panel. */
    class?: ClassValue | undefined;
} = $props();
</script>

<ResizablePanel {...attributes} class={cn(resizablePanelClass, className)} />
