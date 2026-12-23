<!--
@component
A group of panels that the user can resize with a handle between each two panels. Put a `ResizablePanel`, then a
`ResizableHandle`, then a `ResizablePanel` in it. A panel can contain a different group, for example a page above a
panel.

The group fills its box, so give the box a size. Each panel size is a percentage of the group. Use `onLayoutCommit` to
save the sizes when a drag or a key stops. Use `controller` to collapse, expand, or resize a panel from a different
control.

Rules:
- Import UI SDK only through the adapter in `vendor/ui_sdk`. (AGENTS.md)
- Do not add layout CSS for the panels. UI SDK lays them out. (AGENTS.md, "Use what the library gives")
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import type { ClassValue } from "svelte/elements";
import { resizableClass } from "./resizable.styles.js";
import { cn } from "../../vendor/shadcn/utils.js";
import { Resizable } from "../../vendor/ui_sdk/index.js";

let {
    orientation = "horizontal",
    layout = $bindable(),
    class: className,
    ...attributes
}: Omit<ComponentProps<typeof Resizable>, "class" | "orientation" | "layout"> & {
    /** `horizontal` (the default) puts the panels side by side. `vertical` puts them one above the other. */
    orientation?: "horizontal" | "vertical";
    /** The size of each panel in percent, in panel order. Bind it to control the group. */
    layout?: number[] | undefined;
    /** The classes of the group. */
    class?: ClassValue | undefined;
} = $props();
</script>

<Resizable {...attributes} {orientation} bind:layout class={cn(resizableClass, className)} />
