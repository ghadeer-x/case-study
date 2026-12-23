<!--
@component
The part of a sidebar that scrolls. Put it in `Sidebar.Root`, between `Sidebar.Header` and `Sidebar.Footer`.

It has the gap of the shadcn `SidebarContent`, in a grid. The shadcn part hides the scroll bar and has no option to show it,
so this part uses `ScrollArea`, which shows a thin thumb with no track. `Sidebar.Header` and `Sidebar.Footer` read
its scroll position to show their edge lines. The pages fade at an edge where more pages are out of view.
The visible scrollbar sits above the inner edge of the resize divider. ScrollArea has no option for this order.
-->
<script lang="ts">
import type { Snippet } from "svelte";
import { ScrollArea } from "../scroll_area/index.js";

let {
    children,
}: {
    /** The content that scrolls, for example `Sidebar.Group` parts. */
    children?: Snippet;
} = $props();
</script>

<ScrollArea
    data-sidebar="content"
    class="row-start-2 min-h-0 [&>[data-slot=scroll-area-scrollbar][data-visible]]:z-1"
    contentClass="grid gap-2 [--radius:var(--radius-xl)]"
>
    {@render children?.()}
</ScrollArea>
