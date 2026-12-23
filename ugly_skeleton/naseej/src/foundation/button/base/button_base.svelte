<script lang="ts">
import type { Component } from "svelte";
import type { HTMLButtonAttributes } from "svelte/elements";
import {
    type ActionButtonVariant,
    type ButtonIntent,
    type ButtonSize,
    buttonStyle,
} from "./button.styles.js";
import ButtonTooltip, { type TooltipAlign } from "./button_tooltip.svelte";
import { announce, Button, type ButtonActionDetails } from "../../../vendor/ui_sdk/index.js";

export type ButtonContentProps = {
    /**
     * The translated name of the action or the destination, for example `m.search()`.
     * An icon-only button uses it as the accessible name and the tooltip.
     */
    label: string;
    /** The height of the button: `xs` 1.5rem, `sm` 2rem, `default` 2.25rem, or `lg` 2.5rem. */
    size?: ButtonSize;
} & (
    | { icon?: undefined; showLabel?: false }
    | {
          /** The glyph from `@a27/naseej/foundation/icon`, for example `SearchIcon`. Assistive technology does not read it. */
          icon: Component;
          /** If `true`, the button shows the label after the icon. If `false`, the button shows only the icon. */
          showLabel?: boolean;
      }
);

export type ActionButtonProps = Omit<HTMLButtonAttributes, "variant" | "size" | "tone" | "disabled" | "onclick"> &
    ButtonContentProps & {
        /**
         * `default` for usual actions, also for a commitment such as a purchase.
         * `destructive` for a permanent deletion or another loss that the user cannot undo. The emphasis does not change.
         */
        intent?: ButtonIntent;
        /**
         * `active`: the user can press the button.
         * `disabled`: the action is not available.
         * `loading`: an operation that the application controls is in progress. The button keeps focus.
         */
        state?: "active" | "disabled" | "loading";
        /** The translated text that a screen reader announces if the button is busy for more than one second. */
        loadingAnnouncement?: string;
        /**
         * The place of the tooltip of an icon-only button, in the text direction. The default is `center`.
         * Use `start` or `end` for a button at the edge of the window, so the tooltip arrow stays on the button.
         */
        tooltipAlign?: TooltipAlign;
        /**
         * Runs the action. It gets the mouse event and the UI SDK action details.
         * If it returns a promise, the button stays in the loading state until the promise settles.
         */
        onclick?: (event: MouseEvent, details: ButtonActionDetails) => unknown;
    };

let {
    class: className,
    variant,
    icon: Icon,
    intent = "default",
    label,
    loadingAnnouncement = "Loading",
    onclick,
    showLabel = false,
    size,
    state = "active",
    tooltipAlign,
    type,
    ...props
}: ActionButtonProps & {
    variant: ActionButtonVariant;
} = $props();

const iconOnly = $derived(Boolean(Icon) && !showLabel);

/** A short load shows no announcement. A load that is longer than this delay is announced to a screen reader. */
const LOADING_ANNOUNCEMENT_DELAY_MS = 1000;

function announceLoading() {
    const timer = setTimeout(() => announce(loadingAnnouncement), LOADING_ANNOUNCEMENT_DELAY_MS);
    return () => clearTimeout(timer);
}
</script>

<ButtonTooltip label={iconOnly ? label : undefined} align={tooltipAlign} attributes={props}>
    {#snippet control(attributes)}
        <Button
            {...attributes}
            class={buttonStyle(variant, iconOnly, { size, intent, className })}
            type={type ?? "button"}
            disabled={state !== "active"}
            focusableWhenDisabled={state === "loading"}
            pendingAnnouncement=""
            {onclick}
        >
            {#snippet render({ props: buttonProps, state: buttonState, children })}
                {const loading = $derived(state === "loading" || buttonState.pending)}
                <!--
                    Two click handlers run, and both are necessary:
                    - `onclick` on `Button` is the caller handler. `@ui-sdk` runs it, and it manages the pending state.
                    - `attributes.onclick` comes from the tooltip trigger, and it closes the tooltip on a click.
                      `@ui-sdk` removes an `onclick` that it gets in its attributes, so it does not forward this handler.
                      Thus it goes directly on the element. Do not remove it as a duplicate.
                -->
                <button
                    {...buttonProps}
                    type={type ?? "button"}
                    onclick={attributes.onclick}
                    aria-busy={loading || undefined}
                    data-intent={intent}
                    data-pending={loading ? "" : undefined}
                    {@attach loading ? announceLoading : undefined}
                >
                    {#if Icon}
                        <Icon />
                    {:else}
                        {@render children?.(buttonState)}
                    {/if}
                    {#if !iconOnly}
                        <span>{label}</span>
                    {/if}
                </button>
            {/snippet}
        </Button>
    {/snippet}
</ButtonTooltip>
