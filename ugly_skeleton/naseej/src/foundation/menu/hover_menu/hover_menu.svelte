<!--
@component
A menu of links that opens only when a mouse or a pen hovers its trigger. It is a pointer shortcut.

- It does not open on touch, on a click, or on keyboard focus.
- The trigger does not announce a popup, because a keyboard user cannot open it.
- The links in the menu are not in the tab order.

Use it only if each link in the menu has a different path for touch users and keyboard users. Example: the breadcrumb
menus in the top bar address. If no such path exists, use `ClickMenu`.

A long menu opens with a short list: the first five links and a row with the number of the other links. That row
shows all links in the same menu. The menu ends 84px above the lower edge of its
boundary: the window, or the `boundary` element. Its rows keep their height and scroll, and a fade at the bottom shows
that more rows follow.

The menu is not in a portal. Thus it inherits the `data-theme` of the area that contains it. The floating layer uses
`position: fixed`, so a parent with `overflow: hidden` does not clip the menu. The menu uses the text direction of
its trigger.
-->
<script lang="ts">
import { ContentButton } from '../../button/index.js'
import type { Snippet } from "svelte";
import { MenuController } from "../base/menu.controller.svelte.js";
import {
    menuContentClass,
    menuItemClass,
    menuRowsClass,
    menuViewportClass,
} from "../base/menu.styles.js";
import type { MenuLink } from "../base/menu_link.js";
import {
    HOVER_MENU_CLOSE_DELAY_MS,
    HOVER_MENU_OPEN_DELAY_MS,
} from "../base/menu_timing.js";
import { ScrollArea } from "../../scroll_area/index.js";
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from "../../../vendor/shadcn/components/ui/hover-card/index.js";

let {
    label,
    links,
    currentHref,
    moreLabel,
    boundary,
    trigger,
    onOpenChange,
}: {
    /** The translated name of the menu, for example "Spaces". */
    label: string;
    /** The links, in the order that the menu shows them. */
    links: readonly MenuLink[];
    /** The `href` of the current location. The menu marks this link with `aria-current="page"`. */
    currentHref?: string | undefined;
    /** The translated text of the row that shows the omitted links, for example "40 more". */
    moreLabel: (count: number) => string;
    /**
     * The element that the menu stays inside, for example the main page. The menu ends 84px above its lower
     * edge, and its rows scroll. Without it, the window is the boundary.
     */
    boundary?: HTMLElement | null | undefined;
    /** The trigger element. Spread `props` on the element, for example `<a {...props}>`. */
    trigger: Snippet<[props: Record<string, unknown>]>;
    /** Called when the menu opens or closes. */
    onOpenChange?: ((open: boolean) => void) | undefined;
} = $props();

const menu = new MenuController(
    () => links,
    () => boundary,
);

/**
 * The trigger keeps only the pointer behavior of the registry trigger.
 * Note: this list uses the prop names of the Bits UI `LinkPreview` trigger. After a Bits UI update, examine the names.
 * The "Hover menu" story fails if keyboard focus opens the menu or if the trigger announces a popup.
 * Without the focus handlers, keyboard focus does not open the menu. Without the popup attributes and `role="button"`,
 * the trigger stays a plain link for assistive technology, and does not announce a popup that the user cannot open.
 */
function pointerOnly(props: Record<string, unknown>): Record<string, unknown> {
    const {
        role: _role,
        onfocus: _onfocus,
        onblur: _onblur,
        "aria-haspopup": _haspopup,
        "aria-expanded": _expanded,
        "aria-controls": _controls,
        ...pointer
    } = props;
    return pointer;
}
</script>

<svelte:window bind:innerHeight={menu.windowHeight} />

<HoverCard
    bind:open={() => menu.open, menu.setOpen}
    openDelay={HOVER_MENU_OPEN_DELAY_MS}
    closeDelay={HOVER_MENU_CLOSE_DELAY_MS}
    {onOpenChange}
>
    <HoverCardTrigger bind:ref={menu.trigger}>
        {#snippet child({ props })}
            {@render trigger(pointerOnly(props))}
        {/snippet}
    </HoverCardTrigger>
    <HoverCardContent
        portalProps={{ disabled: true }}
        dir={menu.dir}
        side="bottom"
        align="start"
        collisionPadding={menu.padding}
        class={menuContentClass}
    >
        <ScrollArea class="min-h-0" viewportClass={menuViewportClass} contentClass={menuRowsClass}>
            <ul class="grid" aria-label={label}>
                {#each menu.list.shown as link (link.href)}
                    <li class="grid">
                        <a
                            class={menuItemClass}
                            href={link.href}
                            aria-current={link.href === currentHref ? "page" : undefined}
                            onclick={() => menu.setOpen(false)}
                        >
                            <bdi class="truncate">{link.title}</bdi>
                        </a>
                    </li>
                {/each}
            </ul>
            {#if menu.list.omitted > 0}
                <!-- The row shows all links in the same menu. The pointer stays in the menu, so the menu stays open. -->
                <ContentButton type="button" class={[menuItemClass, "text-ui-secondary"]} onclick={menu.expand}>
                    {moreLabel(menu.list.omitted)}
                </ContentButton>
            {/if}
        </ScrollArea>
    </HoverCardContent>
</HoverCard>
