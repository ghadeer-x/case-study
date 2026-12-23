<!--
@component
The part of a sidebar above `Sidebar.Content`. It does not scroll.

A hairline at its lower edge shows only while content has scrolled up under the header. When the content is at the
top, the line is hidden, so a sidebar that does not scroll shows no line.
The line also hides while the pointer is over the header, so it does not show under the highlight of a header row.
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import { edgeLineClass } from "./sidebar_edge.js";
import { Header, Separator } from "../../vendor/shadcn/components/ui/sidebar/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

let { class: className, children, ...attributes }: ComponentProps<typeof Header> = $props();
</script>

<Header {...attributes} class={cn("group/sidebar-header relative row-start-1 grid", className)}>
    {@render children?.()}
    <Separator
        decorative
        data-sidebar="header-edge"
        class={[
            edgeLineClass,
            "bottom-0",
            "group-has-[[data-sidebar=content]:not([data-at-y-start])]/sidebar:opacity-35",
            "group-hover/sidebar-header:invisible",
        ]}
    />
</Header>
