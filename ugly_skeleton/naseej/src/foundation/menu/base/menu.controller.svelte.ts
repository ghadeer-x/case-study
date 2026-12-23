/**
 * The menu controller. It keeps the state that `ClickMenu` and `HoverMenu` share: the open state, the short list, the
 * space around the panel, and the text direction.
 *
 * Rules:
 * - Each opening starts with the short list. A close resets the expanded state. (menu_list.ts)
 * - Read the boundary and the text direction only while the menu is open. (menu_boundary.ts, menu_direction.ts)
 * - The actions are arrow functions, so a template can give them directly to a binding or a handler.
 *
 * Not here:
 * - The parts of each menu, for example the focus move after "more". Each menu owns its parts.
 *
 * @module
 */
import { menuPadding } from "./menu_boundary.js";
import { directionOf } from "./menu_direction.js";
import type { MenuLink } from "./menu_link.js";
import { menuList } from "./menu_list.js";

export class MenuController {
    /** `true` while the menu is open. Change it with `setOpen`. */
    open = $state(false);
    /** `true` after the user shows all links. A close sets it to `false`. */
    expanded = $state(false);
    /** The trigger element. The menu reads its text direction. */
    trigger = $state<HTMLElement | null>(null);
    /** The height of the window. The menu binds it, so the space around the panel follows a resize. */
    windowHeight = $state(0);
    readonly #links: () => readonly MenuLink[];
    readonly #boundary: () => HTMLElement | null | undefined;

    /** `links` and `boundary` are getters, so the controller follows a change of the props. */
    constructor(links: () => readonly MenuLink[], boundary: () => HTMLElement | null | undefined) {
        this.#links = links;
        this.#boundary = boundary;
    }

    /** The links to show, and the number of links that the short list omits. */
    readonly list = $derived.by(() => menuList(this.#links(), this.expanded));

    /** The space around the panel. The boundary is read again when the menu opens and when the window height changes. */
    readonly padding = $derived.by(() => {
        if (!this.open) return menuPadding(undefined, this.windowHeight);
        return menuPadding(this.#boundary(), this.windowHeight);
    });

    /** The text direction of the trigger, read when the menu opens. */
    readonly dir = $derived.by(() => {
        if (!this.open) return "ltr";
        return directionOf(this.trigger);
    });

    /** Opens or closes the menu. A closed menu forgets the expanded state, so the next opening shows the short list. */
    setOpen = (value: boolean): void => {
        this.open = value;
        if (!value) this.expanded = false;
    };

    /** Shows all links in the same menu. */
    expand = (): void => {
        this.expanded = true;
    };
}
