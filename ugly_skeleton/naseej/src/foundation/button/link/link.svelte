<script lang="ts" module>
import type { HTMLAnchorAttributes } from "svelte/elements";
import type { ButtonContentProps } from "../base/button_base.svelte";

export type LinkProps = Omit<HTMLAnchorAttributes, "variant" | "size" | "tone" | "href"> &
    ButtonContentProps & {
        /** The destination. */
        href: string;
    };
</script>

<!--
@component
A link with the shape of a button. Use it to go to a destination. Set the destination with `href`.
An action button must not go to a destination.
-->

<script lang="ts">
import { buttonStyle } from "../base/button.styles.js";
import ButtonTooltip from "../base/button_tooltip.svelte";

let {
    class: className,
    children,
    href,
    icon: Icon,
    label,
    showLabel = false,
    size,
    type,
    ...props
}: LinkProps = $props();
const iconOnly = $derived(Boolean(Icon) && !showLabel);
</script>

<ButtonTooltip label={iconOnly ? label : undefined} attributes={props}>
    {#snippet control(attributes)}
        <a
            {...attributes}
            {href}
            {type}
            class={buttonStyle("link", iconOnly, { size, className })}
            data-slot="link-button"
        >
            {#if Icon}
                <Icon />
            {:else}
                {@render children?.()}
            {/if}
            {#if !iconOnly}
                <span>{label}</span>
            {/if}
        </a>
    {/snippet}
</ButtonTooltip>
