/**
 * The short list of a menu. A long menu opens with the first links and a row that shows the rest.
 *
 * Rules:
 * - Each opening starts with the short list. The menu that owns the expanded state resets it on close. (user,
 *   2026-12-11)
 * - Do not hide only one link. A row that names one more link takes the same space as that link.
 *
 * @module
 */
import type { MenuLink } from "./menu_link.js";

/** The number of links in the short list. */
export const MENU_SHORT_LENGTH = 5;

/** The links that a menu shows, and the number of links that the short list omits. */
export type MenuList = { readonly shown: readonly MenuLink[]; readonly omitted: number };

/** The links to show. A list that is expanded, or that has at most one link more than the short list, shows all. */
export function menuList(links: readonly MenuLink[], expanded: boolean): MenuList {
    if (expanded || links.length <= MENU_SHORT_LENGTH + 1) return { omitted: 0, shown: links };
    return { omitted: links.length - MENU_SHORT_LENGTH, shown: links.slice(0, MENU_SHORT_LENGTH) };
}
