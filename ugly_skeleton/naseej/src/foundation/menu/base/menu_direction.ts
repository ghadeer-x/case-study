/**
 * The text direction of a menu trigger. Read it when the menu opens, so the menu follows the area that contains the
 * trigger, for example a space with a different locale. Bits UI sets `dir="ltr"` on the floating layer if no `dir`
 * is given.
 */
export function directionOf(element: HTMLElement | null): "ltr" | "rtl" {
    if (element && getComputedStyle(element).direction === "rtl") return "rtl";
    return "ltr";
}
