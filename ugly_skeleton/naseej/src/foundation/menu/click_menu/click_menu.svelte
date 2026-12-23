<!--
@component
A menu of links that opens when the user clicks, touches, or presses Enter on its trigger.

- The trigger announces the popup with `aria-haspopup` and `aria-expanded`.
- Focus moves into the menu when it opens. The arrow keys move between the links, and Escape closes the menu.
- Focus goes back to the trigger when the menu closes.

All users can open this menu. If the menu must open on hover, and other paths exist for touch users and keyboard
users, use `HoverMenu`.

A long menu opens with a short list: the first five links and a row with the number of the other links. That row
shows all links in the same menu, and focus goes to the first link that it adds. The menu ends 84px above the
lower edge of its boundary: the window, or the `boundary` element. Its rows keep their height and scroll, and a fade at
the bottom shows that more rows follow.

The menu is not in a portal. Thus it inherits the `data-theme` of the area that contains it. The floating layer uses
`position: fixed`, so a parent with `overflow: hidden` does not clip the menu. The menu uses the text direction of
its trigger.
-->
<script lang="ts">
import { type Snippet, tick } from "svelte";
import { MenuController } from "../base/menu.controller.svelte.js";
import {
    menuContentClass,
    menuItemClass,
    menuRowsClass,
    menuViewportClass,
} from "../base/menu.styles.js";
import type { MenuLink } from "../base/menu_link.js";
import { MENU_SHORT_LENGTH } from "../base/menu_list.js";
import { ScrollArea } from "../../scroll_area/index.js";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../../../vendor/shadcn/components/ui/dropdown-menu/index.js";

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
    /** The trigger element. Spread `props` on a focusable element, for example `<ContentButton {...props}>`. */
    trigger: Snippet<[props: Record<string, unknown>]>;
    /** Called when the menu opens or closes. */
    onOpenChange?: ((open: boolean) => void) | undefined;
} = $props();

const menu = new MenuController(
    () => links,
    () => boundary,
);
let contentRef = $state<HTMLElement | null>(null);

/**
 * Shows all links. The row goes away, so focus goes to the first link that the short list omitted. The arrow keys then
 * go on from there.
 */
async function showAll(event: Event) {
    event.preventDefault();
    menu.expand();
    await tick();
    contentRef?.querySelector<HTMLElement>(`[data-menu-index="${MENU_SHORT_LENGTH}"]`)?.focus();
}
</script>

<svelte:window bind:innerHeight={menu.windowHeight} />

<DropdownMenu bind:open={() => menu.open, menu.setOpen} dir={menu.dir} {onOpenChange}>
    <DropdownMenuTrigger bind:ref={menu.trigger}>
        {#snippet child({ props })}
            {@render trigger(props)}
        {/snippet}
    </DropdownMenuTrigger>
    <DropdownMenuContent
        bind:ref={contentRef}
        portalProps={{ disabled: true }}
        aria-label={label}
        align="start"
        collisionPadding={menu.padding}
        class={menuContentClass}
    >
        <ScrollArea class="min-h-0" viewportClass={menuViewportClass} contentClass={menuRowsClass} menu>
            {#each menu.list.shown as link, index (link.href)}
                <DropdownMenuItem class={menuItemClass}>
                    {#snippet child({ props })}
                        <a
                            {...props}
                            href={link.href}
                            data-menu-index={index}
                            aria-current={link.href === currentHref ? "page" : undefined}
                        >
                            <bdi class="truncate">{link.title}</bdi>
                        </a>
                    {/snippet}
                </DropdownMenuItem>
            {/each}
            {#if menu.list.omitted > 0}
                <!-- The row shows all links in the same menu, so the menu stays open. -->
                <DropdownMenuItem class={[menuItemClass, "text-ui-secondary"]} closeOnSelect={false} onSelect={showAll}>
                    {moreLabel(menu.list.omitted)}
                </DropdownMenuItem>
            {/if}
        </ScrollArea>
    </DropdownMenuContent>
</DropdownMenu>
