<!--
@component
The dot icon: a small filled circle in the center of a 24 × 24 grid. A dense list uses it in place of a full icon.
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
    fill="currentColor"
    aria-hidden="true"
    {...props}
>
    <circle cx="12" cy="12" r="2.5" />
</svg>
