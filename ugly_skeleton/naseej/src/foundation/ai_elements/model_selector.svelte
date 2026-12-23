<!-- @component Model and agent-scope dropdown pill built on vendored shadcn DropdownMenu matching shadcn-svelte ModelSelector. -->
<script lang="ts">
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "../../vendor/shadcn/components/ui/dropdown-menu/index.js";
import { Button } from "../../vendor/shadcn/components/ui/button/index.js";
import { ArrowDownIcon, LockIcon, SparklesIcon } from "../icon/index.js";
import { cn } from "../../vendor/shadcn/utils.js";

export type SelectorOption = Readonly<{
    id: string;
    label: string;
    description?: string;
}>;

let {
    value,
    options,
    groupLabel,
    plannerName,
    plannerLabel,
    onChange,
    class: className,
}: {
    /** Currently selected agent scope/mode id. */
    value: string;
    /** Selectable agent identity / scope options. */
    options: readonly SelectorOption[];
    /** Localized heading for the scope radio group. */
    groupLabel: string;
    /** Active planner/model identifier shown for transparency. */
    plannerName?: string;
    /** Localized label for the planner/model section. */
    plannerLabel?: string;
    /** Called when the user picks a different option. */
    onChange: (id: string) => void;
    /** Optional trigger button classes. */
    class?: string;
} = $props();

const selected = $derived(options.find((item) => item.id === value) ?? options[0]);
</script>

<DropdownMenu>
    <DropdownMenuTrigger>
        {#snippet child({ props })}
            <Button
                {...props}
                type="button"
                variant="ghost"
                size="sm"
                aria-label={groupLabel}
                class={cn(
                    "h-7 gap-1.5 rounded-full border border-border/80 bg-ui-canvas px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50",
                    className,
                )}
            >
                <LockIcon class="size-3 shrink-0 text-primary" />
                <span class="truncate">{selected?.label ?? value}</span>
                <ArrowDownIcon class="size-3 shrink-0 text-muted-foreground" />
            </Button>
        {/snippet}
    </DropdownMenuTrigger>

    <DropdownMenuContent align="start" class="w-72 rounded-xl border border-border bg-popover p-1.5 shadow-lg">
        {#if plannerName && plannerLabel}
            <DropdownMenuLabel class="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] font-normal text-muted-foreground">
                <span class="inline-flex items-center gap-1.5">
                    <SparklesIcon class="size-3.5 text-primary" />
                    <span>{plannerLabel}</span>
                </span>
                <span dir="ltr" class="truncate rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground [unicode-bidi:isolate]">{plannerName}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
        {/if}

        <DropdownMenuLabel class="px-2 py-1 text-[11px] font-medium text-muted-foreground">{groupLabel}</DropdownMenuLabel>
        <DropdownMenuRadioGroup {value} onValueChange={onChange}>
            {#each options as option (option.id)}
                <DropdownMenuRadioItem value={option.id} class="flex flex-col items-start gap-0.5 rounded-lg py-1.5">
                    <span class="text-xs font-medium text-foreground">{option.label}</span>
                    {#if option.description}
                        <span class="text-[11px] leading-snug text-muted-foreground">{option.description}</span>
                    {/if}
                </DropdownMenuRadioItem>
            {/each}
        </DropdownMenuRadioGroup>
    </DropdownMenuContent>
</DropdownMenu>
