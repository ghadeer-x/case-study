<script lang="ts" module>
/** The place of a tooltip along its control, in the text direction. */
export type TooltipAlign = "start" | "center" | "end";
</script>

<script lang="ts">
import type { Snippet } from "svelte";
import { buttonTooltipArrowStyle, buttonTooltipStyle } from "./button.styles.js";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../tooltip/index.js";

type ControlAttributes = Record<string, unknown> & { onclick?: (event: MouseEvent) => void };

let {
    label,
    align = "center",
    attributes,
    control,
}: {
    label?: string;
    /**
     * The place of the tooltip along the control, in the text direction. Use `start` or `end` for a control at the edge
     * of the window. Then the tooltip does not move away from the control, and the arrow stays on the control center.
     */
    align?: TooltipAlign;
    attributes: Record<string, unknown>;
    control: Snippet<[ControlAttributes]>;
} = $props();

const generatedId = $props.id();
const triggerId = $derived((attributes["id"] as string | undefined) ?? generatedId);

/**
 * The text direction of the control.
 *
 * `bits-ui` gives the tooltip `dir="ltr"` if no `BitsConfig` sets the direction. Then `start` is always the left side,
 * and the tooltip text is left to right also in Arabic. Thus the tooltip reads the direction of its control when it
 * opens.
 */
let direction = $state<"ltr" | "rtl">("ltr");

function readDirection(open: boolean) {
    if (!open) return;
    const trigger = document.querySelector(`#${triggerId}`);
    if (!trigger) return;
    if (getComputedStyle(trigger).direction === "rtl") direction = "rtl";
    else direction = "ltr";
}
</script>

{#if label}
    <!-- The open delay comes from `TooltipProvider`. -->
    <Tooltip onOpenChange={readDirection}>
        <TooltipTrigger {...attributes} id={triggerId}>
            {#snippet child({ props })}
                <!--
                    The caller can give a separate accessible name. Toggle buttons can keep the same name in all states.
                    A screen reader can read the default label twice if `aria-describedby` points to the tooltip.
                    Keep only the description that the caller gives.
                -->
                {@render control({
                    ...props,
                    "aria-label": attributes["aria-label"] ?? label,
                    "aria-labelledby": undefined,
                    "aria-describedby": attributes["aria-describedby"],
                })}
            {/snippet}
        </TooltipTrigger>
        <!--
            `bits-ui` does not set a role on the tooltip content, so this sets it.
            - `collisionPadding`: the tooltip stays 8px from the window edge. It moves along the edge, and the arrow
              stays on the control.
            - `arrowPadding`: the arrow stays 8px from the box ends, so it does not go on a round corner.
        -->
        <TooltipContent
            role="tooltip"
            dir={direction}
            {align}
            class={buttonTooltipStyle}
            arrowClasses={buttonTooltipArrowStyle}
            collisionPadding={4}
            arrowPadding={4}
        >
            {label}
        </TooltipContent>
    </Tooltip>
{:else}
    {@render control(attributes)}
{/if}
