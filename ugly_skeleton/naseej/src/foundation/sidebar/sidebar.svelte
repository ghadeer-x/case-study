<!--
@component
The root of a sidebar: the panel and its resize divider. Put the other parts in it, in this order:
`Sidebar.Header`, `Sidebar.Content`, and `Sidebar.Footer`. Only `Sidebar.Content` scrolls.

The panel is a grid with one row for each part. `Sidebar.Content` gets the free height. A part that the caller does not
give takes no space.

The caller controls the position and the width of the panel. Drag the divider or use the arrow keys to change the width.
-->
<script lang="ts">
import type { Snippet } from "svelte";

let {
    id,
    label,
    dividerLabel,
    side,
    width,
    onWidthChange,
    onDragChange,
    children,
}: {
    /** The ID that the divider and the external controls refer to. */
    id: string;
    /** The translated name of the panel. */
    label: string;
    /** The translated name of the resize divider. */
    dividerLabel: string;
    /** The physical edge of the panel. The divider is on the opposite edge. */
    side: "left" | "right";
    /** The width in rem. It must be between 12 and 24. */
    width: number;
    /** Applies a width from the divider. The value is in rem. */
    onWidthChange: (width: number) => void;
    /** Tells the caller when a pointer drag starts or stops. */
    onDragChange?: (drag: boolean) => void;
    /** The parts of the panel: `Sidebar.Header`, `Sidebar.Content`, and `Sidebar.Footer`. */
    children?: Snippet;
} = $props();

const minWidth = 12;
const maxWidth = 24;
const growthDirection = $derived({ left: 1, right: -1 }[side]);
let drag = $state.raw<{ id: number; pixelsPerRem: number; width: number; x: number }>();

function resize(next: number) {
    const clamped = Math.min(maxWidth, Math.max(minWidth, next));
    if (clamped !== width) onWidthChange(clamped);
}

function handleKey(event: KeyboardEvent) {
    const widths = new Map([
        ["ArrowLeft", width - growthDirection],
        ["ArrowRight", width + growthDirection],
        ["Home", minWidth],
        ["End", maxWidth],
    ]);
    const next = widths.get(event.key);
    if (next === undefined) return;
    event.preventDefault();
    resize(next);
}

function startDrag(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (event.button !== 0 || drag) return;
    const pixelsPerRem = Number(getComputedStyle(document.documentElement).fontSize.replace("px", ""));
    if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, pixelsPerRem, width, x: event.clientX };
    onDragChange?.(true);
}

function moveDivider(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    resize(drag.width + ((event.clientX - drag.x) / drag.pixelsPerRem) * growthDirection);
}

function stopDrag(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    onDragChange?.(false);
}
</script>

<!--
The `aside` element is the landmark. The panel uses the classes of the shadcn root with `collapsible="none"`. That root
needs the shadcn provider, but no exported part reads the sidebar context, so this file does not mount them.
The caller controls the width.
-->
<aside {id} aria-label={label} class="relative h-full">
    <div
        class="group/sidebar grid h-full grid-rows-[auto_minmax(0,1fr)_auto] bg-sidebar text-sidebar-foreground"
        style:width="{width}rem"
    >
        {@render children?.()}
    </div>
    <!--
    The vendor rail toggles the sidebar. This divider takes pointer and keyboard input to resize it.
    Its center is on the edge of the panel, so half of it is above the content beside the panel.
    It is transparent. Only keyboard focus shows its handle.
    Only the keyboard focuses it. A mouse press does not move focus, so after a drag, focus does not stay in the panel
    and keep a preview of the panel open.
    -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (The divider is an interactive separator.) -->
    <hr
        tabindex="0"
        aria-orientation="vertical"
        aria-controls={id}
        aria-label={dividerLabel}
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        aria-valuenow={Math.round(width * 10) / 10}
        class={[
            "absolute inset-y-0 m-0 grid h-full w-2 cursor-ew-resize touch-none place-items-center select-none border-0",
            "opacity-0 focus-visible:opacity-100 focus-visible:outline-hidden",
            "after:h-6 after:w-1 after:rounded-full after:bg-sidebar-ring",
            side === "left" ? "right-0 translate-x-1/2" : "left-0 -translate-x-1/2",
        ]}
        onkeydown={handleKey}
        onmousedown={(event) => event.preventDefault()}
        onpointerdown={startDrag}
        onpointermove={moveDivider}
        onpointerup={stopDrag}
        onpointercancel={stopDrag}
        onlostpointercapture={stopDrag}
    >
</aside>
