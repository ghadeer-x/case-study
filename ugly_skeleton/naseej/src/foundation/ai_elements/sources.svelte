<!-- @component Sleek inline citation pills with HoverCard previews matching shadcn-svelte Sources & InlineCitation. -->
<script lang="ts">
import { ContentButton } from '../button/index.js'
import { Badge } from "../../vendor/shadcn/components/ui/badge/index.js";
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from "../../vendor/shadcn/components/ui/hover-card/index.js";
import { FileTextIcon } from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

export type SourceItem = Readonly<{
    id: string;
    title: string;
    subtitle: string;
    badge?: string;
}>;

let {
    heading,
    sources,
    onSelect,
    class: className,
}: {
    /** Localized screen-reader / subtle heading for the source chips. */
    heading: string;
    /** Verified source items to display. */
    sources: readonly SourceItem[];
    /** Invoked when the user clicks a source pill. */
    onSelect?: (source: SourceItem) => void;
    /** Optional container classes. */
    class?: string;
} = $props();
</script>

{#if sources.length}
    <div data-slot="ai-sources" role="group" aria-label={heading} class={cn("flex flex-wrap items-center gap-1.5", className)}>
        {#each sources as source, index (source.id)}
            <HoverCard openDelay={160} closeDelay={80}>
                <HoverCardTrigger>
                    {#snippet child({ props })}
                        <ContentButton
                            {...props}
                            type="button"
                            onclick={() => onSelect?.(source)}
                            class="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border bg-ui-surface-1 py-0.5 ps-1.5 pe-2.5 text-[11px] text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <span
                                aria-hidden="true"
                                class="grid size-4 shrink-0 place-items-center rounded-full bg-accent font-mono text-[10px] font-semibold text-primary"
                            >
                                {index + 1}
                            </span>
                            <bdi dir="auto" class="max-w-40 truncate">{source.title}</bdi>
                        </ContentButton>
                    {/snippet}
                </HoverCardTrigger>
                <HoverCardContent class="w-64 space-y-1.5 rounded-xl border border-border bg-popover p-3 text-xs shadow-lg">
                    <div class="flex items-start justify-between gap-2">
                        <span class="inline-flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
                            <FileTextIcon class="size-3.5 shrink-0 text-primary" />
                            <bdi dir="auto" class="truncate">{source.title}</bdi>
                        </span>
                        {#if source.badge}
                            <Badge variant="secondary" dir="ltr" class="shrink-0 font-mono text-[10px] [unicode-bidi:isolate]">{source.badge}</Badge>
                        {/if}
                    </div>
                    <p dir="ltr" class="font-mono text-[11px] text-muted-foreground [unicode-bidi:isolate]">{source.subtitle}</p>
                </HoverCardContent>
            </HoverCard>
        {/each}
    </div>
{/if}
