<!--
@component
The robot face icon. It follows the Hugeicons style: a 24 × 24 grid, a 1.5 stroke, and round caps and joins.

At rest, the icon shows a rounded robot head with two eyes and two antennae.
When the parent button is hovered, has keyboard focus, or has `aria-expanded="true"`,
a waveform draws once between the antenna tips over 480 ms and stays visible.
When all of these conditions stop, the waveform disappears immediately.
If the user turns on reduced motion, the waveform appears immediately.
-->
<script lang="ts">
import type { SVGAttributes } from "svelte/elements";

const props: SVGAttributes<SVGSVGElement> = $props();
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
    class={["robot-face", props.class]}
>
    <rect x="3.5" y="8.5" width="17" height="12" rx="4.5" />
    <path d="M9 13.5V15.5M15 13.5V15.5" />
    <path d="M8.5 8.5L6.9 4.9M15.5 8.5L17.1 4.9" />
    <circle cx="6.5" cy="4" r="1" />
    <circle cx="17.5" cy="4" r="1" />
    <path class="waveform" pathLength="1" d="M9 4Q10 2 11 4T13 4T15 4" />
</svg>

<style>
/* The waveform is hidden at rest. The opacity also hides the round cap at the start of the empty dash. */
.waveform {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    opacity: 0;
}

/*
 * The selector applies only when the svg is a direct child of a Naseej button.
 * The `group/button` class marks a Naseej button, so another parent element does not change the icon.
 */
:global(.group\/button:is(:hover, :focus-visible, [aria-expanded="true"])) > .robot-face .waveform {
    stroke-dashoffset: 0;
    opacity: 1;
}

/* Only the visible state has a transition. Thus the waveform draws once and disappears immediately. */
@media (prefers-reduced-motion: no-preference) {
    :global(.group\/button:is(:hover, :focus-visible, [aria-expanded="true"])) > .robot-face .waveform {
        transition: stroke-dashoffset 480ms ease-out;
    }
}
</style>
