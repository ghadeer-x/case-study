<!--
@component
The handle between two panels of a `Resizable` group. It is the gap between the panels, with a thin pill in its middle.
The pill has the hairline color at rest and the main accent on hover and during a drag. At a limit, the pointer can go
on: the pill then moves only a little farther and stretches, more for a larger distance. On release, it springs back. The user drags it, or gives it the focus and uses the arrow keys. Enter or a double-click
collapses or restores a collapsible panel beside it.

Give it a translated `label` that names the panel that it resizes. The handle has a hit area wider than its line, so a
pointer does not have to touch the line itself.

Rules:
- Import UI SDK only through the adapter in `vendor/ui_sdk`. (AGENTS.md)
- Show the pill by default. The user wants a visible handle with an elastic motion. (workbench/_index.md)
- Measure the stretch only during a drag, once in each animation frame, after UI SDK moved the handle.
  (resizable_stretch.ts)
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import type { ClassValue } from "svelte/elements";
import {
    resizableGripClass,
    resizableGripSize,
    resizableHandleClass,
} from "./resizable.styles.js";
import {
    measureStretch,
    NO_STRETCH,
    type Stretch,
    type StretchStart,
    startStretch,
} from "./resizable_stretch.js";
import { cn } from "../../vendor/shadcn/utils.js";
import { ResizableHandle } from "../../vendor/ui_sdk/index.js";

let {
    label,
    grip = true,
    class: className,
    ...attributes
}: Omit<ComponentProps<typeof ResizableHandle>, "class" | "children" | "render" | "aria-label"> & {
    /** The translated name of the handle, for example "Resize the side pane". */
    label: string;
    /** `false` to show only the gap, with no pill. The default is `true`. */
    grip?: boolean;
    /** The classes of the handle. */
    class?: ClassValue | undefined;
} = $props();

let stretch = $state<Stretch>(NO_STRETCH);
let frame = 0;

/** The offset of the pill past the limit: a small part of `--grip-nudge`, on the side of the limit. */
const nudge = $derived(`calc(var(--grip-nudge) * ${stretch.amount * stretch.side})`);

function press(event: PointerEvent) {
    if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
    const handle = event.currentTarget;
    const start: StretchStart = startStretch(handle, event);
    const move = (next: PointerEvent) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            stretch = measureStretch(handle, start, { x: next.clientX, y: next.clientY });
        });
    };
    const release = () => {
        cancelAnimationFrame(frame);
        stretch = NO_STRETCH;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
}
</script>

<ResizableHandle {...attributes} aria-label={label} class={cn(resizableHandleClass, className)} onpointerdown={press}>
    {#snippet children(state)}
        {#if grip}
            <span
                aria-hidden="true"
                data-stretching={stretch.amount > 0 || undefined}
                class={[resizableGripClass, resizableGripSize[state.orientation]]}
                style:--grip-stretch={stretch.amount}
                style:translate={state.orientation === "horizontal" ? `${nudge} 0` : `0 ${nudge}`}
            ></span>
        {/if}
    {/snippet}
</ResizableHandle>
