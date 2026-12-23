<script module lang="ts">
import { CheckField } from "../checkbox/index.js";
import { defineMeta } from "@storybook/svelte-vite";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
import { PrimaryButton } from "../button/index.js";
import { ExpandableNotice } from "./index.js";
import { m } from "../../paraglide/messages.js";

const { Story } = defineMeta({
    component: ExpandableNotice,
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Expandable Notice",
});

const restart = fn();
</script>

{#snippet template()}
    <div class="w-full max-w-80">
        <ExpandableNotice summary={m.notice_story_update()}>
            <div class="grid gap-2">
                <label class="grid grid-flow-col items-center justify-center gap-2 text-xs">
                    <CheckField/> {m.notice_story_automatic()}
                </label>
                <PrimaryButton label={m.notice_story_restart()} size="xs" class="w-full" onclick={restart} />
            </div>
        </ExpandableNotice>
    </div>
{/snippet}

<!-- The compact notice shows its summary. -->
<Story
    name="Collapsed"
    play={async ({ canvas }) => {
        const summary = canvas.getByRole("button", { name: m.notice_story_update() });
        await expect(summary).toHaveAttribute("aria-expanded", "false");
        await expect(canvas.queryByRole("checkbox")).toBeNull();
    }}
/>

<!-- The open notice keeps its controls available when the pointer moves from the summary to the details. -->
<Story
    name="Expanded"
    play={async ({ canvas, userEvent }) => {
        const summary = canvas.getByRole("button", { name: m.notice_story_update() });
        await userEvent.hover(summary);
        const option = await canvas.findByRole("checkbox", { name: m.notice_story_automatic() });
        await userEvent.click(option);
        await expect(option).toBeChecked();
        await userEvent.click(canvas.getByRole("button", { name: m.notice_story_restart() }));
        await expect(restart).toHaveBeenCalledOnce();
        await expect(summary).toHaveAttribute("aria-expanded", "true");
    }}
/>

<!-- A preview closes when the pointer leaves. A control with focus keeps the details open. -->
<Story
    name="The notice closes when the pointer and focus leave"
    play={async ({ canvas, canvasElement, userEvent }) => {
        const summary = canvas.getByRole("button", { name: m.notice_story_update() });
        await userEvent.hover(summary);
        await userEvent.hover(canvasElement);
        await expect(summary).toHaveAttribute("aria-expanded", "false");

        await userEvent.hover(summary);
        const option = await canvas.findByRole("checkbox", { name: m.notice_story_automatic() });
        await userEvent.click(option);
        await userEvent.hover(canvasElement);
        await expect(summary).toHaveAttribute("aria-expanded", "true");
        await userEvent.tab();
        await expect(canvas.getByRole("button", { name: m.notice_story_restart() })).toHaveFocus();
        await userEvent.tab();
        await expect(summary).toHaveAttribute("aria-expanded", "false");
    }}
/>

<!-- Enter opens the notice. Escape returns focus to the summary. Space can open and close it again. -->
<Story
    name="The keyboard opens and closes the notice"
    play={async ({ canvas, userEvent }) => {
        const summary = canvas.getByRole("button", { name: m.notice_story_update() });
        summary.focus();
        await userEvent.keyboard("{Enter}");
        const option = await canvas.findByRole("checkbox", { name: m.notice_story_automatic() });
        await userEvent.tab();
        await expect(option).toHaveFocus();
        await userEvent.keyboard("{Escape}");
        await expect(summary).toHaveFocus();
        await expect(summary).toHaveAttribute("aria-expanded", "false");
        await userEvent.keyboard(" ");
        await expect(summary).toHaveAttribute("aria-expanded", "true");
        await userEvent.keyboard(" ");
        await expect(summary).toHaveAttribute("aria-expanded", "false");
    }}
/>

<!-- A touch can open or close the notice. Touch contact alone does not start a hover preview. -->
<Story
    name="A tap toggles the notice"
    play={async ({ canvas, userEvent }) => {
        const summary = canvas.getByRole("button", { name: m.notice_story_update() });
        await fireEvent.pointerEnter(summary, { pointerType: "touch" });
        await expect(summary).toHaveAttribute("aria-expanded", "false");
        await userEvent.pointer({ keys: "[TouchA]", target: summary });
        await expect(summary).toHaveAttribute("aria-expanded", "true");
        await userEvent.pointer({ keys: "[TouchA]", target: summary });
        await expect(summary).toHaveAttribute("aria-expanded", "false");
    }}
/>

<!-- The open and close actions finish without motion when the user selects reduced motion. -->
<Story
    name="Reduced motion removes the height animation"
    play={async ({ canvas, canvasElement, userEvent }) => {
        if (import.meta.env.MODE !== "test") return;
        const { commands } = await import("vitest/browser");
        await commands.setReducedMotion("reduce");
        try {
            const summary = canvas.getByRole("button", { name: m.notice_story_update() });
            await userEvent.hover(summary);
            await expect(await canvas.findByRole("checkbox")).toBeVisible();
            await expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0);
            await userEvent.hover(canvasElement);
            await waitFor(() => expect(canvas.queryByRole("checkbox")).toBeNull());
            await expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0);
        } finally {
            await commands.setReducedMotion(null);
        }
    }}
/>
