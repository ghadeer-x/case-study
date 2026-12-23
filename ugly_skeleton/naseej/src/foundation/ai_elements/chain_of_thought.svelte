<!-- @component Compact pill trigger that expands into a sleek ChainOfThought vertical timeline. -->
<script lang="ts">
import type { Snippet } from "svelte";
import { Collapsible } from "../../vendor/bits_ui/index.js";
import { Badge } from "../../vendor/shadcn/components/ui/badge/index.js";
import {
    AlertCircleIcon,
    CheckCircleIcon,
    ChevronEndIcon,
    CrossCircleIcon,
    LockIcon,
} from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

export type ChainStep = Readonly<{
    id: string;
    label: string;
    status: "ok" | "refused" | "error";
    detail?: string;
    durationMs?: number;
}>;

let {
    title,
    summary,
    badge,
    steps,
    defaultOpen = false,
    children,
    class: className,
}: {
    /** Localized collapsible trigger title. */
    title: string;
    /** Optional compact inline metric summary (e.g. "3 masked · 3 calls · 12ms"). */
    summary?: string;
    /** Optional trailing metadata badge (e.g. prompt version). */
    badge?: string;
    /** Ordered pipeline steps to render inside the chain. */
    steps: readonly ChainStep[];
    /** Whether the trace starts expanded. */
    defaultOpen?: boolean;
    /** Optional extra content below the step list (masked payloads, tool cards, cost). */
    children?: Snippet;
    /** Optional container classes. */
    class?: string;
} = $props();

let open = $state(false);
$effect(() => {
    if (defaultOpen) open = true;
});
</script>

<Collapsible.Root bind:open data-slot="ai-chain-of-thought" class={cn("w-full text-xs", className)}>
    <Collapsible.Trigger
        class={cn(
            "inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-start text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
            open
                ? "border-primary/30 bg-accent/60 text-primary"
                : "border-border bg-ui-surface-1 text-muted-foreground hover:border-primary/30 hover:text-foreground",
        )}
    >
        <LockIcon class="size-3 shrink-0 text-primary" />
        <span class="truncate">{title}</span>
        {#if summary}
            <span class="hidden text-[10px] text-muted-foreground sm:inline">· {summary}</span>
        {/if}
        <ChevronEndIcon class={cn("size-3 shrink-0 transition-transform rtl:-scale-x-100", open && "rotate-90 rtl:-rotate-90")} />
    </Collapsible.Trigger>

    <Collapsible.Content class="mt-2 space-y-3 rounded-xl border border-border bg-ui-surface-1 p-3 shadow-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
            {#if summary}
                <span class="text-[11px] text-muted-foreground">{summary}</span>
            {/if}
            {#if badge}
                <Badge variant="outline" dir="ltr" class="font-mono text-[10px] [unicode-bidi:isolate]">{badge}</Badge>
            {/if}
        </div>

        {#if steps.length}
            <ol class="relative space-y-2 border-s-2 border-accent ps-3">
                {#each steps as step (step.id)}
                    <li class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <span class="inline-flex min-w-0 items-center gap-1.5">
                            {#if step.status === "ok"}
                                <CheckCircleIcon class="size-3.5 shrink-0 text-primary" />
                            {:else if step.status === "refused"}
                                <AlertCircleIcon class="size-3.5 shrink-0 text-ui-series-2" />
                            {:else}
                                <CrossCircleIcon class="size-3.5 shrink-0 text-destructive" />
                            {/if}
                            <span class="font-medium text-foreground">{step.label}</span>
                            {#if step.detail}
                                <span dir="ltr" class="truncate font-mono text-[10px] text-muted-foreground [unicode-bidi:isolate]">{step.detail}</span>
                            {/if}
                        </span>
                        {#if step.durationMs !== undefined}
                            <span dir="ltr" class="font-mono text-[10px] text-muted-foreground [unicode-bidi:isolate]">{step.durationMs}ms</span>
                        {/if}
                    </li>
                {/each}
            </ol>
        {/if}
        {@render children?.()}
    </Collapsible.Content>
</Collapsible.Root>
