<!--
@component
One link in a `SidebarList`: an optional icon and the label.

The active link has the selected fill, and it tells screen readers that it is the current page. A link under the
pointer has half of the selected fill. The active link keeps the font weight of the list, so its text does not get
wider when it becomes active.

The other attributes and the `class` go to the `<a>` element. A UI SDK part gives its props to the link through its
`render` snippet, for example the props of a drag.
-->
<script module lang="ts">
// cspell:words superellipse
import { sidebarMenuButtonVariants } from "../../vendor/shadcn/components/ui/sidebar/sidebar-menu-button.svelte";
import { cn } from "../../vendor/shadcn/utils.js";
/** The registry has no continuous corner curve. A smaller circular radius gives a similar outline in other browsers. */
export const sidebarRowCorners =
    "rounded-lg supports-[corner-shape:superellipse(1)]:rounded-xl [corner-shape:superellipse(1.6)]";

/**
 * The registry uses `sidebar-accent` for the hover, the press, and the active row. In a27, "accent" is only the
 * accent color of the theme. These classes give the state fills, as `AGENTS.md` tells. `cn` removes the registry
 * classes for the same states.
 */
const stateStyle = [
    "hover:bg-ui-selected/50 hover:text-ui-primary",
    "active:bg-ui-selected active:text-ui-primary data-active:bg-ui-selected data-active:text-ui-primary",
    "data-active:font-[weight:inherit]",
];

/**
 * The classes of one sidebar row: a `SidebarLink` or a `SidebarButton`.
 * The small registry row keeps the regular padding. These insets give page titles more room.
 * The gap is one spacing step smaller than the registry `gap-2`, so the label stays near its icon.
 */
export const sidebarRowClass = cn(
    sidebarMenuButtonVariants({ size: "sm" }),
    stateStyle,
    sidebarRowCorners,
    "h-7.5 gap-1.5 px-2 py-1 text-start",
);
</script>

<script lang="ts">
import type { Component } from "svelte";
import type { HTMLAnchorAttributes } from "svelte/elements";
import { MenuItem } from "../../vendor/shadcn/components/ui/sidebar/index.js";

let {
    href,
    label,
    icon: Icon,
    active = false,
    class: className,
    ...rest
}: Omit<HTMLAnchorAttributes, "href" | "children"> & {
    /** The destination. */
    href: string;
    /** The text of the link, as the user wrote it or translated. */
    label: string;
    /** The glyph from `@a27/naseej/foundation/icon`, for example `markIcon("&")`. */
    icon?: Component | undefined;
    /** `true` if the link opens the current page. */
    active?: boolean;
} = $props();
</script>

<MenuItem>
    <a
        {...rest}
        {href}
        class={cn(sidebarRowClass, className)}
        data-active={active || undefined}
        aria-current={active ? "page" : undefined}
    >
        {#if Icon}
            <Icon />
        {/if}
        <span>{label}</span>
    </a>
</MenuItem>
