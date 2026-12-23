<!--
@component
The resizable group in the layout of the workbench: a main page with a panel below it, and a side pane beside it.
The side pane and the panel close when the user drags their handle until only a few pixels of them show. UI SDK
closes a collapsible panel when the pointer goes past half of its minimum size, so a small minimum, for example
`"24px"`, lets the pane shrink with the pointer and close near the edge.

Rules:
- Find each handle by its role and its translated name. (storybook_stories.md)
-->
<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, fireEvent, waitFor } from "storybook/test";
import { Resizable, ResizableHandle, ResizablePanel } from "./index.js";
import { m } from "../../paraglide/messages.js";
import { getTextDirection } from "../../paraglide/runtime.js";

const { Story } = defineMeta({
    component: Resizable,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Resizable",
});

/**
 * Each pane looks like a workbench surface, so the gap of the handle shows between the panes. The surface is a box in
 * the panel, not the panel itself. Padding and a border on the panel stay when it closes, so it would not reach a size of 0.
 */
const pane = "rounded-lg border border-ui-hairline bg-ui-surface-1 p-3";

/** The size of the panel before the handle, as the handle tells it to assistive technology. */
function sizeBefore(handle: HTMLElement) {
    return Number(handle.getAttribute("aria-valuenow"));
}

/** The pill of a handle. It is hidden from assistive technology, so it has no role to find. */
function pillOf(handle: HTMLElement) {
    const pill = handle.querySelector("span");
    if (!pill) throw new Error("Fixture failure: the handle has no pill.");
    return pill;
}

/**
 * Drags a handle by a distance in pixels along its group. A negative distance moves toward the panel before the handle:
 * the main page for the side handle, and a27 for the panel handle. The main page is at the inline start, so a
 * horizontal drag follows the text direction.
 */
async function drag(handle: HTMLElement, distance: number) {
    const rect = handle.getBoundingClientRect();
    // UI SDK drags only with the main button of a primary mouse pointer.
    const start = {
        buttons: 1,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        isPrimary: true,
        pointerId: 1,
        pointerType: "mouse",
    };
    let end = { ...start, clientY: start.clientY + distance };
    if (handle.getAttribute("aria-orientation") === "vertical") {
        let inlineSign = 1;
        if (getTextDirection() === "rtl") inlineSign = -1;
        end = { ...start, clientX: start.clientX + distance * inlineSign };
    }
    await fireEvent.pointerDown(handle, { ...start, button: 0 });
    await fireEvent.pointerMove(handle, end);
}

/**
 * Examines that a closed panel has no size and that its handle is at the edge of the group. The user sees this as a
 * handle that snaps to the edge, so the story examines the layout. (storybook_stories.md)
 */
async function expectClosedAtEdge(handle: HTMLElement, axis: "width" | "height") {
    const closed = handle.nextElementSibling;
    const group = handle.parentElement;
    if (!closed || !group) throw new Error("Fixture failure: the handle has no closed panel after it.");
    await expect(closed.getBoundingClientRect()[axis]).toBe(0);
    const handleRect = handle.getBoundingClientRect();
    const groupRect = group.getBoundingClientRect();
    if (axis === "height") return expect(handleRect.bottom).toBe(groupRect.bottom);
    if (getTextDirection() === "rtl") return expect(handleRect.left).toBe(groupRect.left);
    return expect(handleRect.right).toBe(groupRect.right);
}
</script>

<!--
Sample data: "a27", "Personal 4", and "Output" are titles of sample pages, not product text.
The main page has the same minimum in each direction: 30% of the width and 30% of the height.
-->
{#snippet layout(grip: boolean)}
    <div class="h-72">
        <Resizable>
            <ResizablePanel defaultSize={65} minSize={30}>
                <Resizable orientation="vertical">
                    <ResizablePanel defaultSize={70} minSize={30}><div class={pane}>a27</div></ResizablePanel>
                    <ResizableHandle label={m.resizable_story_panel()} {grip} />
                    <ResizablePanel defaultSize={30} minSize="24px" collapsible
                        ><div class={pane}>Output</div></ResizablePanel
                    >
                </Resizable>
            </ResizablePanel>
            <ResizableHandle label={m.resizable_story_side()} {grip} />
            <ResizablePanel defaultSize={35} minSize="24px" collapsible
                ><div class={pane}>Personal 4</div></ResizablePanel
            >
        </Resizable>
    </div>
{/snippet}

<!--
The usual layout. Each handle shows a pill in the gap. Hover a pill to see it get the accent color and grow. The arrow
keys move the handle that has the focus.
-->
<Story
    name="Side pane and panel"
    play={async ({ canvas, userEvent }) => {
        const side = canvas.getByRole("separator", { name: m.resizable_story_side() });
        const panel = canvas.getByRole("separator", { name: m.resizable_story_panel() });
        await expect(side).toHaveAttribute("aria-orientation", "vertical");
        await expect(panel).toHaveAttribute("aria-orientation", "horizontal");
        const before = sizeBefore(side);
        side.focus();
        await userEvent.keyboard("{ArrowLeft}");
        await expect(sizeBefore(side)).not.toBe(before);
    }}
>
    {#snippet template()}
        {@render layout(true)}
    {/snippet}
</Story>

<!-- Only the gap shows between the panels. Use it where a pill adds noise, for example between two small panels. -->
<Story
    name="No pill"
    play={async ({ canvas }) => {
        const side = canvas.getByRole("separator", { name: m.resizable_story_side() });
        await expect(side.childElementCount).toBe(0);
    }}
>
    {#snippet template()}
        {@render layout(false)}
    {/snippet}
</Story>

<!--
At the limit of the main page, in width or in height, the pointer goes on into the main page. The pill moves only a little farther and
stretches from its middle. When the pointer comes back, the pill shortens. Release returns it to its rest state.
-->
<Story
    name="A drag past the limit stretches the pill"
    play={async ({ canvas }) => {
        const side = canvas.getByRole("separator", { name: m.resizable_story_side() });
        const pill = pillOf(side);
        await drag(side, -2000);
        await waitFor(() => expect(pill).toHaveAttribute("data-stretching"));
        await fireEvent.pointerUp(side, { pointerId: 1 });
        await waitFor(() => expect(pill).not.toHaveAttribute("data-stretching"));
        // The panel handle stops at the minimum height of a27, and stretches in the same way.
        const panel = canvas.getByRole("separator", { name: m.resizable_story_panel() });
        await drag(panel, -2000);
        await waitFor(() => expect(pillOf(panel)).toHaveAttribute("data-stretching"));
        await fireEvent.pointerUp(panel, { pointerId: 1 });
        await waitFor(() => expect(pillOf(panel)).not.toHaveAttribute("data-stretching"));
    }}
>
    {#snippet template()}
        {@render layout(true)}
    {/snippet}
</Story>

<!-- In the normal range, the handle follows the pointer, so the pill keeps its length and does not stretch. -->
<Story
    name="A drag in the normal range does not stretch the pill"
    play={async ({ canvas }) => {
        const side = canvas.getByRole("separator", { name: m.resizable_story_side() });
        const before = sizeBefore(side);
        await drag(side, -40);
        await waitFor(() => expect(sizeBefore(side)).not.toBe(before));
        await expect(pillOf(side)).not.toHaveAttribute("data-stretching");
        await fireEvent.pointerUp(side, { pointerId: 1 });
    }}
>
    {#snippet template()}
        {@render layout(true)}
    {/snippet}
</Story>

<!--
A drag toward the side pane closes it when only a few pixels of it show. Its width becomes 0, and the handle snaps to
the edge. The main page gets all of the width. The pill does not stretch toward the closed pane. Only the main page,
which cannot close, gives the stretch.
-->
<Story
    name="A drag to the edge closes the side pane"
    play={async ({ canvas }) => {
        const side = canvas.getByRole("separator", { name: m.resizable_story_side() });
        await drag(side, 2000);
        await waitFor(() => expect(sizeBefore(side)).toBe(100));
        // The limit of a closed pane is its close, not a stop, so the pill does not stretch toward it.
        await new Promise(requestAnimationFrame);
        await expect(pillOf(side)).not.toHaveAttribute("data-stretching");
        await fireEvent.pointerUp(side, { pointerId: 1 });
        await expectClosedAtEdge(side, "width");
    }}
>
    {#snippet template()}
        {@render layout(true)}
    {/snippet}
</Story>

<!-- A drag toward the panel closes it near the bottom. Its height becomes 0, and the handle snaps to the bottom edge. -->
<Story
    name="A drag to the edge closes the panel"
    play={async ({ canvas }) => {
        const panel = canvas.getByRole("separator", { name: m.resizable_story_panel() });
        await drag(panel, 2000);
        await waitFor(() => expect(sizeBefore(panel)).toBe(100));
        await fireEvent.pointerUp(panel, { pointerId: 1 });
        await expectClosedAtEdge(panel, "height");
    }}
>
    {#snippet template()}
        {@render layout(true)}
    {/snippet}
</Story>

<!-- Enter on the handle closes the side pane, and a second Enter opens it again at its last size. -->
<Story
    name="Enter closes the side pane"
    play={async ({ canvas, userEvent }) => {
        const side = canvas.getByRole("separator", { name: m.resizable_story_side() });
        side.focus();
        await userEvent.keyboard("{Enter}");
        await expect(sizeBefore(side)).toBe(100);
        await userEvent.keyboard("{Enter}");
        await expect(sizeBefore(side)).toBe(65);
    }}
>
    {#snippet template()}
        {@render layout(true)}
    {/snippet}
</Story>
