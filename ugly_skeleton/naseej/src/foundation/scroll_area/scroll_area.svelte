<!--
@component
A scroll region with a thin round thumb and no track. The browser does the scrolling, so the wheel, touch, the keyboard,
and find in page work as usual.

- The thumb shows only while the user scrolls, and hides a short time after the scroll stops. Use `type` to change
  this.
- If the region has no focusable content, the region itself is a tab stop, so keyboard users can scroll it. In a menu,
  set `menu`: the menu moves focus with the arrow keys, so the region is no tab stop.
- The thumb looks the same in all browsers, because the region hides the native scroll bar and draws its own thumb.

Give the region a size, for example with `class="min-h-0"` in a grid row with a `1fr` track. A region with no fixed
size can give its scroller a maximum height with `viewportClass`. The content fades at an edge where
more content is out of view. Set `fade={false}` to remove the fade.

Rules:
- For a horizontal region, apply the fade only at the inline end. (workbench/_index.md)
-->
<script lang="ts">
import type { Snippet } from "svelte";
import type { ClassValue, HTMLAttributes } from "svelte/elements";
import {
    horizontalFadeClass,
    scrollAreaFadeClass,
    scrollAreaRootClass,
    scrollAreaScrollbarClass,
    scrollAreaThumbClass,
    scrollAreaViewportClass,
} from "./scroll_area.styles.js";
import { cn } from "../../vendor/shadcn/utils.js";
import {
    ScrollArea,
    ScrollAreaContent,
    ScrollAreaScrollbar,
    ScrollAreaThumb,
    type ScrollAreaType,
    ScrollAreaViewport,
} from "../../vendor/ui_sdk/index.js";

let {
    label,
    type = "scroll",
    orientation = "vertical",
    fade = true,
    class: className,
    contentClass,
    viewportClass,
    menu = false,
    children,
    ...attributes
}: Omit<HTMLAttributes<HTMLDivElement>, "class" | "children"> & {
    /** The translated name of the region. If you give it, the region is a landmark with this name. */
    label?: string | undefined;
    /**
     * When the thumb shows: `scroll` (the default) only while the user scrolls, `hover` while the pointer is over the
     * region or while the user scrolls, `auto` while the content overflows, and `always` also when the content fits.
     */
    type?: ScrollAreaType;
    /** The axis of the scroll bar. A horizontal region fades at its inline end. */
    orientation?: "vertical" | "horizontal";
    /** `false` to remove the fade at an edge where more content is out of view. The default is `true`. */
    fade?: boolean;
    /** The classes of the region. Give it a size here. */
    class?: ClassValue | undefined;
    /** The classes of the box around the content, for example a grid layout. */
    contentClass?: ClassValue | undefined;
    /**
     * The classes of the scroller, for example a maximum height when the region has no fixed size, or
     * `overscroll-contain`.
     */
    viewportClass?: ClassValue | undefined;
    /**
     * `true` if the region holds the items of a menu. The scroller is then a group of the menu and no tab stop, because
     * the menu moves focus with the arrow keys. The default is `false`.
     */
    menu?: boolean;
    /** The content to scroll. */
    children: Snippet;
} = $props();

let viewport: HTMLDivElement | undefined;

/** Reset scroll position to the start of the region without remounting its content. */
export function scrollToTop() {
    viewport?.scrollTo({ top: 0, left: 0 });
}
</script>

<ScrollArea {...attributes} {type} class={cn(scrollAreaRootClass, className)}>
    <!--
    In a menu, the scroller is a group, because ARIA permits a group of items in a menu, and the scroller has a
    `tabindex`. UI SDK does not change a `tabindex` that the caller gives, so the scroller adds no tab stop.
    -->
    <ScrollAreaViewport
        class={cn(
            scrollAreaViewportClass,
            fade && (orientation === "horizontal" ? horizontalFadeClass : scrollAreaFadeClass),
            viewportClass,
        )}
        role={(menu && "group") || (label && "region") || undefined}
        tabindex={menu ? -1 : undefined}
        aria-label={label}
    >
        {#snippet render({ props: viewportProps, state: viewportState, children: viewportChildren })}
            <div bind:this={viewport} {...viewportProps}>
                {@render viewportChildren?.(viewportState)}
            </div>
        {/snippet}
        <ScrollAreaContent class={cn(contentClass)}> {@render children()} </ScrollAreaContent>
    </ScrollAreaViewport>
    <ScrollAreaScrollbar {orientation} class={scrollAreaScrollbarClass}>
        <ScrollAreaThumb class={scrollAreaThumbClass} />
    </ScrollAreaScrollbar>
</ScrollArea>
