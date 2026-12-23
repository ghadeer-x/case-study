<!-- @component Renders masked text with distinct inline security-token pills for [ORG_1], [IBAN_1], etc. -->
<script lang="ts">
import { cn } from "../../vendor/shadcn/utils.js";

const TOKEN_SPLIT = /(\[(?:ORG|PERSON|IBAN|ID|EMAIL|PHONE|SECRET|FIELD)_\d+\]|⟦[^⟧]+⟧)/g;

let {
    text,
    class: className,
}: {
    /** Masked string containing optional vault tokens. */
    text: string;
    /** Optional classes on the container paragraph. */
    class?: string;
} = $props();

const parts = $derived(
    text.split(TOKEN_SPLIT).filter(Boolean).map((segment, index) => ({
        id: `${index}-${segment}`,
        text: segment,
        isToken: /^\[(?:ORG|PERSON|IBAN|ID|EMAIL|PHONE|SECRET|FIELD)_\d+\]$/.test(segment),
        isEscaped: /^⟦[^⟧]+⟧$/.test(segment),
    })),
);
</script>

<p dir="auto" class={cn("text-xs leading-relaxed text-foreground wrap-anywhere", className)}>
    {#each parts as part (part.id)}
        {#if part.isToken}
            <span
                dir="ltr"
                class="mx-0.5 inline-flex items-center rounded-md border border-page-accent/30 bg-page-hover px-1.5 py-0.2 font-mono text-[11px] font-semibold text-page-accent [unicode-bidi:isolate]"
            >
                {part.text}
            </span>
        {:else if part.isEscaped}
            <span
                dir="ltr"
                class="mx-0.5 inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.2 font-mono text-[11px] text-muted-foreground [unicode-bidi:isolate]"
            >
                {part.text}
            </span>
        {:else}
            {part.text}
        {/if}
    {/each}
</p>
