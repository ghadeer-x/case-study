<!--
@component
The Library Settings icon: a filled version of the ToolCaseIcon. Each part is a filled shape with no stroke.
A gap separates the shapes where they meet: the tools stop above the case, and the circle stops around the star.
The grip is a hole in the case, so it shows the background color.
On hover, the star spins and the circle rises. On keyboard focus, they move there with no animation. Both stay partly
inside the case. With reduced motion, the icon stays still.

Rules:
- Do not animate a change that keyboard focus starts. Chromium closes the page if a view transition starts while a
  focus transition on an SVG part runs. The Library opens with a view transition. (workbench/_index.md)
-->
<script lang="ts" module>
import type { SVGAttributes } from "svelte/elements";
import {
    caseGap,
    caseShape,
    circleShape,
    starGap,
    starShape,
} from "./toolbox_icon_paths.js";

// `transition-transform` has no `motion-safe:` prefix. Without it, the durations below apply to the CSS default
// `transition-property: all`, and the hover color fades with reduced motion. Only the lift is `motion-safe:`.
const lift = [
    "transition-transform duration-200 ease-out",
    "motion-safe:group-hover/button:transform-(--lift) motion-safe:group-focus-visible/button:transform-(--lift)",
    "group-hover/button:duration-(--rise-time)",
    "group-hover/button:ease-(--rise-ease)",
    // Keyboard focus moves the parts at once. Refer to the rule in the header.
    "group-focus-visible/button:transition-none",
];
// The lifts are steps of the gap width (1 unit, half of `STROKE`). Each tool stays partly in the case: the top of the case is at 9.98.
// - The star bottom is at 17.31, so it can rise 7.33. It rises 4 steps and stays near the icon box.
// - The circle bottom is at 14.02, so it can rise 4.04. It rises 3 steps.
const starMotion = [
    lift,
    "origin-[9.49px_9.58px] [--lift:translate(-1px,-4px)_rotate(-150deg)]",
    "[--rise-time:420ms] [--rise-ease:var(--motion-ease-spring)]",
];
const circleMotion = [
    lift,
    "[--lift:translate(1px,-3px)] [--rise-time:var(--motion-duration-drawer)] [--rise-ease:var(--motion-ease-drawer)]",
    "group-hover/button:delay-40",
];
</script>

<script lang="ts">
const props: SVGAttributes<SVGSVGElement> = $props();
const id = $props.id();
</script>

<svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="currentColor"
    color="currentColor"
    aria-hidden="true"
    {...props}
    class={["overflow-visible", props.class]}
>
    <defs>
        <clipPath id="{id}-rim">
            <rect x="-6" y="-8" width="36" height="19" />
        </clipPath>
        <!-- The case and the gap around it hide the tools. -->
        <mask id="{id}-in-front-of-tools" maskUnits="userSpaceOnUse" x="-6" y="-8" width="36" height="36">
            <rect x="-6" y="-8" width="36" height="36" fill="white" />
            <path d={caseGap} fill="black" />
        </mask>
        <!-- The star and the gap around it hide the circle. The gap moves with the star. -->
        <mask id="{id}-behind-star" maskUnits="userSpaceOnUse" x="-6" y="-8" width="36" height="36">
            <rect x="-6" y="-8" width="36" height="36" fill="white" />
            <path d={starGap} class={starMotion} fill="black" />
        </mask>
    </defs>
    <g clip-path={`url(#${id}-rim)`} mask={`url(#${id}-in-front-of-tools)`}>
        <g mask={`url(#${id}-behind-star)`}>
            <path d={circleShape} data-part="circle" class={circleMotion} />
        </g>
        <path d={starShape} data-part="star" class={starMotion} />
    </g>
    <path d={caseShape} data-part="case" fill-rule="evenodd" />
</svg>
