<!--
@component
The scroll area in each direction and at each end of its content.

Rules:
- Examine the active axis in each locale. (storybook_stories.md)
-->
<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, waitFor } from "storybook/test";
import type { ComponentProps } from "svelte";
import { ScrollArea } from "./index.js";
import { m } from "../../paraglide/messages.js";

const { Story } = defineMeta({
    argTypes: {
        type: {
            control: "inline-radio",
            options: ["hover", "scroll", "auto", "always"],
            table: { defaultValue: { summary: "scroll" } },
        },
    },
    args: { class: "h-48 w-64", contentClass: "grid gap-1 p-2 text-sm" },
    component: ScrollArea,
    play: async ({ canvas }) => {
        await measured(canvas.getByRole("region", { name: m.scroll_area_story_label() }));
    },
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Scroll Area",
});

/** Sample data: release titles. They are not product text. */
type ScrollAreaArgs = Omit<ComponentProps<typeof ScrollArea>, "children">;

const releases = Array.from({ length: 30 }, (_, index) => `Release 1.${30 - index}`);

/**
 * Waits until the scroll area measures its content. Before that, the region is not a tab stop yet, and the
 * accessibility check finds a scroll region with no keyboard access.
 */
async function measured(region: HTMLElement) {
    await waitFor(() => expect(region).toHaveAttribute("data-overflow-y"));
}
</script>

<!-- The template reads the label when the story renders, so the label follows the Language menu. -->
{#snippet template(args: ScrollAreaArgs)}
    <ScrollArea {...args} label={m.scroll_area_story_label()}>
        {#each releases as release (release)}
            <p>{release}</p>
        {/each}
    </ScrollArea>
{/snippet}

<!-- The content is taller than the region. The thumb shows only while the user scrolls. -->
<Story name="Content that overflows" />

<!-- The inline end fades while more content is outside the viewport. -->
<Story
    name="A horizontal row reaches its last item"
    args={{ orientation: "horizontal", type: "auto", contentClass: "grid w-max grid-flow-col gap-4 p-2 [&>p]:w-32" }}
    play={async ({ canvas }) => {
        const region = canvas.getByRole("region", { name: m.scroll_area_story_label() });
        await waitFor(() => expect(region).toHaveAttribute("data-overflow-x"));
        region.scrollTo({
            left: getComputedStyle(region).direction === "rtl" ? -region.scrollWidth : region.scrollWidth,
        });
        await waitFor(() => expect(region).toHaveAttribute("data-at-x-end"));
    }}
/>

<!-- The content fits in the region. The region shows no thumb. -->
<Story
    name="Content that fits"
    play={async ({ canvas }) => {
        // A region that does not scroll is not a tab stop.
        const region = canvas.getByRole("region", { name: m.scroll_area_story_label() });
        await expect(region.tabIndex).toBe(-1);
    }}
>
    {#snippet template(args)}
        <ScrollArea {...args} label={m.scroll_area_story_label()}>
            {#each releases.slice(0, 3) as release (release)}
                <p>{release}</p>
            {/each}
        </ScrollArea>
    {/snippet}
</Story>

<!-- The thumb stays visible while the content overflows. Use it if the user must see at once that the region scrolls. -->
<Story name="Thumb always visible" args={{ type: "auto" }} />

<!-- A region with no focusable content is a tab stop, so a keyboard user can scroll it. -->
<Story
    name="A keyboard user can focus the region"
    play={async ({ canvas, userEvent }) => {
        await measured(canvas.getByRole("region", { name: m.scroll_area_story_label() }));
        await userEvent.tab();
        await expect(canvas.getByRole("region", { name: m.scroll_area_story_label() })).toHaveFocus();
    }}
/>

<!-- The thumb shows while the user scrolls, and not while the pointer only rests on the region. -->
<Story
    name="The thumb shows while the user scrolls"
    play={async ({ canvas, canvasElement, userEvent }) => {
        const scrollbar = canvasElement.querySelector('[data-slot="scroll-area-scrollbar"]');
        if (!(scrollbar instanceof HTMLElement)) throw new TypeError("The scroll area has no scroll bar.");
        const region = canvas.getByRole("region", { name: m.scroll_area_story_label() });
        await measured(region);
        await userEvent.hover(region);
        await expect(scrollbar).not.toHaveAttribute("data-visible");
        region.scrollTo({ top: region.scrollHeight });
        await waitFor(() => expect(scrollbar).toHaveAttribute("data-visible"));
    }}
/>

<!-- With `type: "hover"`, the thumb shows while the pointer is over the region. -->
<Story
    name="The thumb shows on hover"
    args={{ type: "hover" }}
    play={async ({ canvas, canvasElement, userEvent }) => {
        const scrollbar = canvasElement.querySelector('[data-slot="scroll-area-scrollbar"]');
        if (!(scrollbar instanceof HTMLElement)) throw new TypeError("The scroll area has no scroll bar.");
        const region = canvas.getByRole("region", { name: m.scroll_area_story_label() });
        await measured(region);
        await expect(scrollbar).not.toHaveAttribute("data-visible");
        await userEvent.hover(region);
        await waitFor(() => expect(scrollbar).toHaveAttribute("data-visible"));
    }}
/>
