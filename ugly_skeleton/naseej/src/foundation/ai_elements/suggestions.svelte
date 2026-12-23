<!-- @component Interactive prompt suggestion cards or compact follow-up pills matching shadcn-svelte Suggestion. -->
<script lang="ts">
import { ContentButton } from '../button/index.js'
import type { Component } from "svelte";
import { Button } from "../../vendor/shadcn/components/ui/button/index.js";
import { SparklesIcon } from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

export type SuggestionItem = Readonly<{
    id?: string;
    label: string;
    description?: string;
    prompt: string;
    icon?: Component;
}>;

let {
    items,
    variant = "pills",
    disabled = false,
    onSelect,
    ariaLabel,
    class: className,
}: {
    /** Ordered prompt suggestions to display. */
    items: readonly SuggestionItem[];
    /** `cards` renders a spacious 2-column empty-state grid; `pills` renders compact follow-up chips. */
    variant?: "cards" | "pills";
    /** Disables all suggestions while a turn is running. */
    disabled?: boolean;
    /** Invoked with the chosen suggestion when clicked. */
    onSelect: (item: SuggestionItem) => void;
    /** Accessible group label. */
    ariaLabel?: string;
    /** Optional container classes. */
    class?: string;
} = $props();
</script>

{#if variant === "cards"}
    <div
        data-slot="ai-suggestions"
        role="group"
        aria-label={ariaLabel}
        class={cn("grid grid-cols-1 gap-2 sm:grid-cols-2", className)}
    >
        {#each items as item (item.id ?? item.label)}
            {const Icon = $derived(item.icon ?? SparklesIcon)}
            <ContentButton
                type="button"
                {disabled}
                onclick={() => onSelect(item)}
                class="group flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-ui-surface-1 p-3 text-start shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-accent/35 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"
            >
                <span
                    aria-hidden="true"
                    class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-accent group-hover:text-primary [&_svg]:size-3.5"
                >
                    <Icon />
                </span>
                <span class="min-w-0 flex-1">
                    <span class="block text-xs font-semibold text-foreground">{item.label}</span>
                    {#if item.description}
                        <span class="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{item.description}</span>
                    {/if}
                </span>
            </ContentButton>
        {/each}
    </div>
{:else}
    <div
        data-slot="ai-suggestions"
        role="group"
        aria-label={ariaLabel}
        class={cn("flex flex-wrap gap-1.5", className)}
    >
        {#each items as item (item.id ?? item.label)}
            <Button
                type="button"
                variant="outline"
                size="sm"
                {disabled}
                onclick={() => onSelect(item)}
                class="h-7 rounded-full border-border bg-ui-surface-1 px-3 text-xs font-normal text-muted-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-accent/40 hover:text-foreground"
            >
                {item.label}
            </Button>
        {/each}
    </div>
{/if}
