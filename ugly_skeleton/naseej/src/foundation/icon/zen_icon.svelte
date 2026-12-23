<!--
@component
The zen icon. It follows the Hugeicons style: a 24 × 24 grid and a 1.5 stroke.

All of the shapes have the same center (12, 12).

- Default: an outer ring and an inner ring.
- Focus: a solid dot shows in the center. This occurs when the parent button has `aria-pressed="true"`, or when
  `active` is `true`, for example in a toast that tells that zen mode started.

The state change only shows or hides the dot. The two rings do not move or change size.
-->
<script lang="ts">
import type { SVGAttributes } from "svelte/elements";

let { active = false, ...props }: SVGAttributes<SVGSVGElement> & { active?: boolean } = $props();
</script>

<svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    aria-hidden="true"
    {...props}
    class={["zen-icon", active && "active", props.class]}
>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle class="dot" cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
</svg>

<style>
.dot {
    visibility: hidden;
}

/*
 * The selector applies only when the svg is a direct child of a Naseej button.
 * The `group/button` class marks a Naseej button, so another parent element does not change the icon.
 */
.active .dot,
:global(.group\/button[aria-pressed="true"]) > .zen-icon .dot {
    visibility: visible;
}
</style>
