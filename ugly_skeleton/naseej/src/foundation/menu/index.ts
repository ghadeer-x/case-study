/**
 * The Naseej menus of links. Application code imports the menus only from this module.
 *
 * The two variants have the same props and the same look. They show the links in their given order. They are
 * different only in how the menu opens:
 *
 * - `ClickMenu`: a click, a touch, or the keyboard opens it. All users can open it. Use this variant by default.
 * - `HoverMenu`: only a mouse or a pen hover opens it. It is a pointer shortcut. Use it only if each link also has a
 *   different path for touch users and keyboard users.
 *
 * If a use has its own order, for example the current item first, the caller puts the links in order before it gives them.
 */

export type { MenuLink } from "./base/menu_link.js";
export { default as ClickMenu } from "./click_menu/click_menu.svelte";
export { default as HoverMenu } from "./hover_menu/hover_menu.svelte";
/** Action menus with nested choices and a programmatic or virtual anchor. */
export {
    createMenuController, Menu, MenuTrigger, MenuContent, MenuGroupLabel, MenuItem,
    MenuItemIndicator, MenuRadioGroup, MenuRadioItem, MenuSeparator,
    MenuSub, MenuSubContent, MenuSubTrigger,
} from "../../vendor/ui_sdk/index.js";
