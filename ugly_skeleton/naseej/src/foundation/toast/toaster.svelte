<!--
@component
Mount the toast region at the root of the app. Give it the text direction and the translated labels.
Sonner shows overlapping toasts at the bottom center. The stack opens on hover or with the Sonner shortcut.
-->
<script lang="ts">
import { CrossCircleIcon } from "../icon/index.js";
import { setClearAllLabel } from "./toast_clear_all.svelte";
import { Toaster } from "../../vendor/sonner/index.js";

let {
    direction,
    label,
    closeLabel,
    clearAllLabel,
}: { direction: "ltr" | "rtl"; label: string; closeLabel: string; clearAllLabel: string } = $props();

setClearAllLabel(() => clearAllLabel);
</script>

<!--
    Sonner sets a fixed desktop width. The `--width` override gives the stack a width that follows the root font size.
    Sonner writes `--width` with a `style:` directive, and that wins against the `style` prop. So the class needs
    `!important`. Sonner has no width option.
    Sonner sets its own font in its stylesheet. The `style` prop wins against it with no `!important`.
    On a small screen, Sonner sets the list and card widths itself.
-->
<Toaster
    dir={direction}
    position="bottom-center"
    offset={{ bottom: 8 }}
    gap={8}
    containerAriaLabel={label}
    closeButton
    closeButtonAriaLabel={closeLabel}
    class="[--width:20rem]!"
    style="font-family: inherit"
    toastOptions={{
        unstyled: true,
        classes: {
            toast: [
                "grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border border-ui-hairline bg-ui-surface-1 px-3 py-2 text-sm text-ui-primary shadow-md",
                // Sonner shows the icon only for some toast types. Then the icon gets the first column.
                "has-data-icon:grid-cols-[auto_minmax(0,1fr)_auto]",
                // Sonner hides the content of rear cards only with its default styles. The clear-all row stays visible.
                "data-[expanded=false]:data-[front=false]:*:not-[.clear-all]:opacity-0",
            ].join(" "),
            icon: "grid size-6 place-items-center rounded-full bg-ui-button-primary text-ui-button-primary [&_svg]:size-4",
            // Sonner adds the class of the toast type to the card. An error icon uses the danger color, not the accent.
            error: "**:data-icon:bg-ui-button-destructive **:data-icon:text-ui-button-destructive-on-fill",
            content: "text-start",
            title: "font-medium leading-6",
            description: "text-ui-secondary",
            closeButton:
                "order-last grid size-6 cursor-pointer place-items-center rounded-sm text-ui-secondary hover:bg-ui-selected/50",
        },
    }}
>
    {#snippet errorIcon()}
        <CrossCircleIcon />
    {/snippet}
</Toaster>
