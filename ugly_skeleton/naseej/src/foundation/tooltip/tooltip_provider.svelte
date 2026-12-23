<!--
@component
The tooltip provider for the app. Put it once near the root, around all of the tooltips.

All tooltips open after the same delay. Set the delay here, not on each tooltip.
600 ms is a little shorter than the 700 ms default of `bits-ui`. A tooltip does not open when the pointer only
moves across a control, but it opens quickly when the user stops on the control.
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import { TooltipProvider } from "../../vendor/shadcn/components/ui/tooltip/index.js";

let { delayDuration = 200, ...props }: ComponentProps<typeof TooltipProvider> = $props();
</script>

<TooltipProvider {delayDuration} {...props} />
