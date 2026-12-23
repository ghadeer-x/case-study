<script lang="ts" module>
import type { Component } from "svelte";
import type { ActionButtonProps } from "../base/button_base.svelte";

export type RailButtonProps = Pick<
    ActionButtonProps,
    "label" | "intent" | "state" | "loadingAnnouncement" | "onclick" | "class" | "style" | "id"
> & {
    /** The glyph from `@a27/naseej/foundation/icon`, above the label. Assistive technology does not read it. */
    icon: Component;
    /**
     * `true` if the button shows the current section of the rail. The button then has the selected fill, and assistive
     * technology reads it as pressed. The default is `false`.
     */
    pressed?: boolean;
};
</script>

<!--
@component
A tall button in a narrow vertical rail, with the icon above the label. Use one for each section of the rail, and set
`pressed` on the button of the current section.

The button fills the width of the rail. The caller gives the rail its width.

Rules:
- A hover uses the selected fill at half, because the button has no fill. (AGENTS.md)
- Use grid for the layout. (AGENTS.md)
-->
<script lang="ts">
import ButtonBase from "../base/button_base.svelte";

let { icon, pressed = false, class: className, ...props }: RailButtonProps = $props();
</script>

<ButtonBase
    {...props}
    {icon}
    showLabel
    variant="ghost"
    aria-pressed={pressed}
    class={[
        // `cn` replaces the registry classes for the same property, so these classes need no `!`.
        "inline-grid h-auto min-h-16 w-full content-center justify-items-center gap-1 rounded-lg px-1 text-xs",
        pressed ? "bg-ui-selected" : "hover:bg-ui-selected/50 dark:hover:bg-ui-selected/50",
        className,
    ]}
/>
