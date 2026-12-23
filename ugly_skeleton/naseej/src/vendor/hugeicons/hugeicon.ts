import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/svelte";
import type { Component } from "svelte";

/**
 * Makes a Svelte component from Hugeicons icon data.
 *
 * This is the only file that renders a Hugeicons icon. The icon is decorative, so it has `aria-hidden`.
 * The control that shows the icon must give the accessible name, for example with a button label.
 *
 * The returned function calls `HugeiconsIcon` as a function. This is the internal Svelte 5 call form of a component,
 * not a public API. A Svelte update can change it. `foundation/icon/index.ts` uses the same form for the sidebar icons.
 */
export function hugeicon(icon: IconSvgElement): Component {
    return (internals) => HugeiconsIcon(internals, { icon, "aria-hidden": "true" });
}
