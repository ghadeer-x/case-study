<!--
@component
One button in a `SidebarList`: an optional icon and the label. It has the same look as a `SidebarLink`.

Use it for a row that does an action in the same place and does not open a URL, for example a row that shows a page in
a different pane. The active button has the selected fill, and it tells screen readers that it is the current item.

The other attributes and the `class` go to the `<button>` element. A UI SDK part gives its props to the button through
its `render` snippet, for example the props of a drag.
-->
<script lang="ts">
import { ContentButton } from '../button/index.js'
import type { Component } from "svelte";
import type { HTMLButtonAttributes } from "svelte/elements";
import { sidebarRowClass } from "./sidebar_link.svelte";
import { MenuItem } from "../../vendor/shadcn/components/ui/sidebar/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

let {
    label,
    icon: Icon,
    active = false,
    onclick,
    class: className,
    ...rest
}: Omit<HTMLButtonAttributes, "type" | "onclick" | "children"> & {
    /** The text of the button, as the user wrote it or translated. */
    label: string;
    /** The glyph from `@a27/naseej/foundation/icon`, for example `markIcon("&")`. */
    icon?: Component | undefined;
    /** `true` if the button is the current item, for example the page that the side pane shows. */
    active?: boolean;
    /** The action of the button. */
    onclick: () => void;
} = $props();
</script>

<MenuItem>
    <ContentButton
        {...rest}
        type="button"
        class={cn(sidebarRowClass, className)}
        data-active={active || undefined}
        aria-current={active || undefined}
        {onclick}
    >
        {#if Icon}
            <Icon />
        {/if}
        <span>{label}</span>
    </ContentButton>
</MenuItem>
