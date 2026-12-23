<!--
@component
The sidebar icon. It follows the Hugeicons style: a 24 × 24 grid, a 1.5 stroke, and round caps and joins.

The icon shows a rounded window frame with a sidebar panel at one side.

- Closed: the panel is moved behind the side edge. Only a 1.5 wide part of it shows, so it looks like a line.
- Open: when the parent button has `aria-expanded="true"`, the panel slides out from the edge like a drawer.

A clip path starts at the side edge of the panel, so the hidden part of the panel does not show.
If the user turns on reduced motion, the change is immediate.

The paths show the sidebar on the left. The icon mirrors itself to put the sidebar on the correct side:

- `side="start"`: the left side in LTR, and the right side in RTL.
- `side="end"`: the right side in LTR, and the left side in RTL.

The mirror uses the CSS `scale` property on the svg, so it does not interfere with a `transform` on the icon, for example a hover scale.
-->
<script lang="ts">
import type { SVGAttributes } from "svelte/elements";

let { side, ...props }: SVGAttributes<SVGSVGElement> & { side: "start" | "end" } = $props();

const clip_id = $props.id();
</script>

<svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    {...props}
    class={["sidebar-icon", side === "start" ? "rtl:-scale-x-100" : "ltr:-scale-x-100", props.class]}
>
    <defs>
        <clipPath id={clip_id}>
            <rect x="5.75" y="7.25" width="13" height="9.5" rx="0.75" />
        </clipPath>
    </defs>
    <rect x="3" y="4.5" width="18" height="15" rx="4" />
    <g clip-path="url(#{clip_id})">
        <rect class="panel" x="5.75" y="7.25" width="5" height="9.5" rx="1" fill="currentColor" stroke="none" />
    </g>
</svg>

<style>
/* Closed: the panel is 5 wide, and 3.5 of it is behind the edge. Thus 1.5 shows, the width of a stroke. */
.panel {
    translate: -3.5px 0;
}

/*
 * The selector applies only when the svg is a direct child of a Naseej button.
 * The `group/button` class marks a Naseej button, so another parent element does not change the icon.
 */
:global(.group\/button[aria-expanded="true"]) > .sidebar-icon .panel {
    translate: 0 0;
}

/* The drawer curve: the panel moves fast at the start and slows down for a long time at the end. */
@media (prefers-reduced-motion: no-preference) {
    .panel {
        transition: translate 300ms cubic-bezier(0.32, 0.72, 0, 1);
    }
}
</style>
