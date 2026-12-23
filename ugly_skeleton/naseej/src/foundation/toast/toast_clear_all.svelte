<script module lang="ts">
import { createContext } from "svelte";

const [getClearAllLabel, setClearAllLabel] = createContext<() => string>();

export { setClearAllLabel };
</script>

<script lang="ts">
import { SecondaryButton } from "../button/index.js";
import { activeToastCount, dismissAllToasts } from "../../vendor/sonner/index.js";

const clearAllLabel = getClearAllLabel();
const hasMultipleToasts = $derived(activeToastCount() > 1);
</script>

{#if hasMultipleToasts}
    <div class="clear-all absolute inset-x-0 bottom-full hidden justify-items-end pb-(--gap)">
        <SecondaryButton
            label={clearAllLabel()}
            size="sm"
            class="rounded-full bg-ui-surface-3 shadow-sm"
            onclick={() => dismissAllToasts()}
        />
    </div>
{/if}

<style>
/* Sonner has per-card actions. Show this action above the top visible card. */
:global(
        :where(
            [data-sonner-toast][data-visible="true"][data-removed="false"]:not(
                :has(~ [data-visible="true"][data-removed="false"])
            )
        )
    )
    > .clear-all {
    display: grid;
}

@media (hover: hover) {
    :global([data-expanded="false"]) > .clear-all {
        display: none;
    }
}
</style>
