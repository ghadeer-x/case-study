<!-- @component Tactile action approval/refusal card matching shadcn-svelte AI Elements Confirmation. -->
<script lang="ts">
import { Badge } from "../../vendor/shadcn/components/ui/badge/index.js";
import { Button } from "../../vendor/shadcn/components/ui/button/index.js";
import { AlertCircleIcon, CheckCircleIcon, CrossCircleIcon } from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

export type ConfirmationState = "requested" | "accepted" | "rejected";

export type ConfirmationField = Readonly<{
    label: string;
    value: string;
}>;

let {
    state: status,
    title,
    description,
    statusLabel,
    fields = [],
    approveLabel,
    denyLabel,
    onApprove,
    onDeny,
    class: className,
}: {
    /** Approval lifecycle state of the gated tool action. */
    state: ConfirmationState;
    /** Action summary title. */
    title: string;
    /** Explanation or host refusal reason. */
    description: string;
    /** Localized state badge text. */
    statusLabel: string;
    /** Optional structured key-value preview rows shown inside the card. */
    fields?: readonly ConfirmationField[];
    /** Optional approve button label when `state === 'requested'`. */
    approveLabel?: string;
    /** Optional deny button label when `state === 'requested'`. */
    denyLabel?: string;
    /** Optional approve handler. */
    onApprove?: () => void;
    /** Optional deny handler. */
    onDeny?: () => void;
    /** Optional container classes. */
    class?: string;
} = $props();
</script>

<div
    data-slot="ai-confirmation"
    data-state={status}
    role={status === "rejected" ? "alert" : "status"}
    class={cn(
        "overflow-hidden rounded-xl border bg-ui-surface-1 text-xs shadow-xs",
        status === "rejected"
            ? "border-destructive/35"
            : status === "accepted"
                ? "border-primary/35"
                : "border-ui-series-2/40",
        className,
    )}
>
    <div
        class={cn(
            "flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5",
            status === "rejected"
                ? "bg-ui-button-destructive-tint/70"
                : status === "accepted"
                    ? "bg-accent/60"
                    : "bg-muted/70",
        )}
    >
        <span class="inline-flex items-center gap-2 font-semibold text-foreground">
            {#if status === "rejected"}
                <CrossCircleIcon class="size-4 shrink-0 text-destructive" />
            {:else if status === "accepted"}
                <CheckCircleIcon class="size-4 shrink-0 text-primary" />
            {:else}
                <AlertCircleIcon class="size-4 shrink-0 text-ui-series-2" />
            {/if}
            <span>{title}</span>
        </span>
        <Badge variant={status === "rejected" ? "destructive" : "secondary"} class="text-[10px]">
            {statusLabel}
        </Badge>
    </div>

    <div class="space-y-2.5 p-3.5">
        <p dir="auto" class="text-xs leading-relaxed text-foreground/90 wrap-anywhere">{description}</p>

        {#if fields.length}
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg bg-ui-canvas px-3 py-2 text-[11px]">
                {#each fields as field (field.label)}
                    <dt class="font-medium text-muted-foreground">{field.label}</dt>
                    <dd dir="auto" class="truncate font-mono text-foreground">{field.value}</dd>
                {/each}
            </dl>
        {/if}

        {#if status === "requested" && (onApprove || onDeny)}
            <div class="flex flex-wrap items-center gap-2 pt-1">
                {#if onApprove && approveLabel}
                    <Button type="button" size="sm" onclick={onApprove} class="h-8 rounded-lg bg-primary px-3 text-xs text-primary-foreground hover:opacity-90">
                        {approveLabel}
                    </Button>
                {/if}
                {#if onDeny && denyLabel}
                    <Button type="button" size="sm" variant="outline" onclick={onDeny} class="h-8 rounded-lg px-3 text-xs">
                        {denyLabel}
                    </Button>
                {/if}
            </div>
        {/if}
    </div>
</div>
