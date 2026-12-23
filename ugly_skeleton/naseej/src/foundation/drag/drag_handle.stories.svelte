<!--
@component
The drag handle in each size and state. The handle alone has no behavior. The space board stories test the drag.

Rules:
- Get each name from `m.*()`, so each story passes in each locale. (storybook_stories.md)
-->
<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, screen } from "storybook/test";
import type { ComponentProps } from "svelte";
import { DragHandle } from "./index.js";
import { m } from "../../paraglide/messages.js";

const { Story } = defineMeta({
    argTypes: {
        size: { control: "inline-radio", options: ["xs", "sm"], table: { defaultValue: { summary: "sm" } } },
    },
    component: DragHandle,
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Drag Handle",
});

type DragHandleArgs = Omit<ComponentProps<typeof DragHandle>, "label">;
</script>

<!-- The template reads the label when the story renders, so the label follows the Language menu. -->
{#snippet template(args: DragHandleArgs)}
    <DragHandle {...args} label={m.drag_story_handle()} />
{/snippet}

<!-- The handle of a card. A pointer drag and the keyboard start at the handle. -->
<Story
    name="Card handle"
    play={async ({ canvas, userEvent }) => {
        const handle = canvas.getByRole("button", { name: m.drag_story_handle() });
        await expect(handle).toHaveAttribute("type", "button");
        // The handle shows no tooltip, because a tooltip covers the item while the user drags it.
        await userEvent.hover(handle);
        await expect(screen.queryByRole("tooltip")).toBeNull();
    }}
/>

<!-- The smaller handle of a row in a dense list, for example a Page in a Space card. -->
<Story name="Row handle" args={{ size: "xs" }} />

<!-- The keyboard picked up the item. The primitive writes `data-moving`, and the handle keeps the selected fill. -->
<Story
    name="Picked up with the keyboard"
    args={{ "data-moving": "" }}
    play={async ({ canvas }) => {
        await expect(canvas.getByRole("button", { name: m.drag_story_handle() })).toHaveAttribute("data-moving");
    }}
/>
