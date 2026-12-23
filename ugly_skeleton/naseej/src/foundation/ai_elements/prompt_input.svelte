<!-- @component Floating modern AI composer built on vendored shadcn InputGroup matching shadcn-svelte PromptInput. -->
<script lang="ts">
import type { Snippet } from "svelte";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupTextarea,
} from "../../vendor/shadcn/components/ui/input-group/index.js";
import { CircleArrowUpIcon } from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

let {
    value = $bindable(""),
    label,
    placeholder,
    submitLabel,
    busyLabel,
    busy = false,
    inputId = "ai-prompt-input",
    onSubmit,
    tools,
    class: className,
}: {
    /** Bound prompt text. */
    value?: string;
    /** Accessible label for the textarea. */
    label: string;
    /** Placeholder hint text. */
    placeholder: string;
    /** Accessible name for the submit button. */
    submitLabel: string;
    /** Accessible name while a turn is running. */
    busyLabel?: string;
    /** Disables input and shows busy state while running. */
    busy?: boolean;
    /** Stable DOM id for the textarea element. */
    inputId?: string;
    /** Invoked when the user submits via button or Enter (without Shift). */
    onSubmit: () => void;
    /** Optional start-side toolbar controls (ModelSelector, vault, BYOK). */
    tools?: Snippet;
    /** Optional classes for the outer form. */
    class?: string;
} = $props();

const canSubmit = $derived(!busy && value.trim().length > 0);

function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (canSubmit) onSubmit();
}

function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        if (canSubmit) onSubmit();
    }
}
</script>

<form data-slot="ai-prompt-input" onsubmit={handleSubmit} class={cn("w-full", className)}>
    <label class="sr-only" for={inputId}>{label}</label>
    <InputGroup
        class="rounded-2xl border border-border bg-ui-surface-1 shadow-sm transition-all focus-within:border-primary/50 focus-within:shadow-md focus-within:ring-2 focus-within:ring-primary/15"
    >
        <InputGroupTextarea
            id={inputId}
            data-assistant-input
            bind:value
            rows={2}
            {placeholder}
            disabled={busy}
            onkeydown={handleKeydown}
            class="max-h-36 min-h-12 px-4 pt-3 pb-1 text-sm text-foreground placeholder:text-muted-foreground/80"
        />
        <InputGroupAddon align="block-end" class="flex w-full items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
            <div class="flex min-w-0 flex-wrap items-center gap-1">
                {@render tools?.()}
            </div>
            <InputGroupButton
                type="submit"
                variant="default"
                size="icon-sm"
                disabled={!canSubmit}
                aria-label={busy ? (busyLabel ?? submitLabel) : submitLabel}
                class="size-8 shrink-0 rounded-full bg-primary text-primary-foreground shadow-xs transition-transform hover:opacity-90 active:scale-95 disabled:opacity-35"
            >
                <CircleArrowUpIcon class="size-4" />
            </InputGroupButton>
        </InputGroupAddon>
    </InputGroup>
</form>
