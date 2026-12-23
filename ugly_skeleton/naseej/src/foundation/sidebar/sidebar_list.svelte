<!--
@component
A list of rows in a sidebar. Put a `SidebarLink` in it for each destination, and a `SidebarButton` for each action.
The registry menu has no padding. The space at each end of this list scrolls with the links.
-->
<script lang="ts">
import type { Snippet } from "svelte";
import { Menu } from "../../vendor/shadcn/components/ui/sidebar/index.js";

let {
    children,
}: {
    /** The `SidebarLink` and `SidebarButton` parts. */
    children: Snippet;
} = $props();
</script>

<Menu class="gap-1 px-3 py-1.5">{@render children()}</Menu>
