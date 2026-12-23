<script lang="ts">
import { SidebarLeftIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/svelte";
import type { ComponentProps } from "svelte";
import { Button } from "../button/index.js";
import { cn } from "../../../utils.js";
import { useSidebar } from "./context.svelte.js";

let {
    ref = $bindable(null),
    class: className,
    onclick,
    ...restProps
}: ComponentProps<typeof Button> & {
    onclick?: (e: MouseEvent) => void;
} = $props();

const sidebar = useSidebar();
</script>

<Button
    bind:ref
    data-sidebar="trigger"
    data-slot="sidebar-trigger"
    variant="ghost"
    size="icon-sm"
    class={cn(className)}
    type="button"
    onclick={(e) => {
        onclick?.(e);
        sidebar.toggle();
    }}
    {...restProps}
>
    <HugeiconsIcon icon={SidebarLeftIcon} strokeWidth={2} class="cn-rtl-flip" />
    <span class="sr-only">Toggle Sidebar</span>
</Button>
