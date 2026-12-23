<!-- @component Sleek collapsible SDK tool-call inspector matching shadcn-svelte AI Elements Tool. -->
<script lang="ts">
import { Collapsible } from "../../vendor/bits_ui/index.js";
import { Badge } from "../../vendor/shadcn/components/ui/badge/index.js";
import {
    AlertCircleIcon,
    CheckCircleIcon,
    ChevronEndIcon,
    ClockIcon,
    CodeIcon,
    CrossCircleIcon,
} from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

export type ToolStatus = "running" | "ok" | "refused" | "error";

let {
    name,
    status,
    statusLabel,
    detail,
    durationMs,
    inputLabel,
    outputLabel,
    input,
    output,
    defaultOpen = false,
    class: className,
}: {
    /** Tool identifier (e.g. `find`, `ask`, `perform`). */
    name: string;
    /** Execution status of the tool call. */
    status: ToolStatus;
    /** Localized short status badge text. */
    statusLabel: string;
    /** Optional short status detail (e.g. `total=2` or `scope_read_only`). */
    detail?: string;
    /** Optional elapsed execution duration in milliseconds. */
    durationMs?: number;
    /** Localized heading for the input payload block. */
    inputLabel: string;
    /** Localized heading for the output payload block. */
    outputLabel: string;
    /** Masked tool input payload. */
    input: unknown;
    /** Masked tool output payload. */
    output: unknown;
    /** Whether the card starts expanded. */
    defaultOpen?: boolean;
    /** Optional extra classes. */
    class?: string;
} = $props();

let open = $state(false);
$effect(() => {
    if (defaultOpen) open = true;
});

const badgeVariant = $derived(
    status === "error" || status === "refused" ? "destructive" as const
    : status === "ok" ? "secondary" as const
    : "outline" as const,
);
</script>

<Collapsible.Root
    bind:open
    data-slot="ai-tool"
    class={cn("overflow-hidden rounded-lg border border-border/80 bg-ui-surface-1 text-xs transition-colors", className)}
>
    <Collapsible.Trigger
        class="flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-start transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
        <span class="flex min-w-0 items-center gap-2">
            <CodeIcon class="size-3.5 shrink-0 text-muted-foreground" />
            <span dir="ltr" class="truncate font-mono text-[11px] font-semibold text-foreground [unicode-bidi:isolate]">{name}</span>
            <Badge variant={badgeVariant} class="h-4.5 gap-1 px-1.5 text-[10px]">
                {#if status === "ok"}
                    <CheckCircleIcon class="size-2.5 text-primary" />
                {:else if status === "refused"}
                    <AlertCircleIcon class="size-2.5" />
                {:else if status === "error"}
                    <CrossCircleIcon class="size-2.5" />
                {:else}
                    <ClockIcon class="size-2.5" />
                {/if}
                <span>{statusLabel}{detail ? ` · ${detail}` : ""}</span>
            </Badge>
        </span>
        <span class="flex shrink-0 items-center gap-1.5 text-muted-foreground">
            {#if durationMs !== undefined}
                <span dir="ltr" class="font-mono text-[10px] [unicode-bidi:isolate]">{durationMs}ms</span>
            {/if}
            <ChevronEndIcon class={cn("size-3 transition-transform rtl:-scale-x-100", open && "rotate-90 rtl:-rotate-90")} />
        </span>
    </Collapsible.Trigger>

    <Collapsible.Content class="grid gap-2 border-t border-border/70 bg-ui-canvas p-2.5">
        <div>
            <p class="mb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{inputLabel}</p>
            <pre dir="ltr" class="max-h-32 overflow-auto rounded-md border border-border/70 bg-ui-surface-1 p-2 font-mono text-[11px] text-foreground">{JSON.stringify(input, null, 2)}</pre>
        </div>
        <div>
            <p class="mb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{outputLabel}</p>
            <pre dir="ltr" class="max-h-40 overflow-auto rounded-md border border-border/70 bg-ui-surface-1 p-2 font-mono text-[11px] text-foreground">{JSON.stringify(output, null, 2)}</pre>
        </div>
    </Collapsible.Content>
</Collapsible.Root>
