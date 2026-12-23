<!--
@component
The part of a sidebar below `Sidebar.Content`. It does not scroll.

A hairline at its upper edge shows only while more content is below, under the footer. When the content is at the
end, the line is hidden, so a sidebar that does not scroll shows no line.
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import { edgeLineClass } from "./sidebar_edge.js";
import { Footer, Separator } from "../../vendor/shadcn/components/ui/sidebar/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

let { class: className, children, ...attributes }: ComponentProps<typeof Footer> = $props();
</script>

<Footer {...attributes} class={cn("relative row-start-3 grid", className)}>
    <Separator
        decorative
        data-sidebar="footer-edge"
        class={[edgeLineClass, "top-0", "group-has-[[data-sidebar=content]:not([data-at-y-end])]/sidebar:opacity-35"]}
    />
    {@render children?.()}
</Footer>
