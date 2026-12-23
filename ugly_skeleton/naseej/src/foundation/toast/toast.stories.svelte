<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, screen, waitFor, within } from "storybook/test";
import { SecondaryButton } from "../button/index.js";
import { CheckCircleIcon, ZenIcon } from "../icon/index.js";
import { Toaster, toast } from "./index.js";
import { m } from "../../paraglide/messages.js";
import { getTextDirection } from "../../paraglide/runtime.js";

const exampleUrl = "https://example.test/workbench/projects/a-note-with-a-long-title-in-the-workbench";

/** The accessible name of the toast region. The name also contains the shortcut, so the match is partial. */
function regionName() {
    return new RegExp(m.toast_notifications(), "u");
}

/** Shows the toast of one button, and gives the card. The card follows the text direction of the locale. */
async function showToast(
    canvas: ReturnType<typeof within>,
    userEvent: { click: (element: Element) => Promise<void> },
    button: string,
) {
    const region = within(canvas.getByRole("region", { name: regionName() }));
    await userEvent.click(canvas.getByRole("button", { name: button }));
    const card = await region.findByRole("listitem");
    await expect(card).toHaveStyle({ direction: getTextDirection() });
    return { card, region };
}

const { Story } = defineMeta({
    // The toast list is one list for the page. Close the toasts of the last story, so each story starts empty.
    beforeEach: async () => {
        toast.dismissAll();
        await waitFor(() => {
            for (const region of screen.queryAllByRole("region", { name: regionName() })) {
                expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
            }
        });
    },
    component: Toaster,
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Toast/Toaster",
});
</script>

<!-- Mount one `Toaster` at the root of the app. Call `toast.success`, `toast.info`, or `toast.error` to show a toast. -->
{#snippet template()}
    <div class="grid justify-items-start gap-2">
        <SecondaryButton
            label={m.toast_story_show_success()}
            onclick={() => toast.success(m.toast_story_success(), { icon: CheckCircleIcon, body: { url: exampleUrl } })}
        />
        <SecondaryButton
            label={m.toast_story_show_info()}
            onclick={() => toast.info(m.toast_story_info(), { icon: ZenIcon })}
        />
        <SecondaryButton
            label={m.toast_story_show_error()}
            onclick={() => toast.error(m.toast_story_error(), { body: m.toast_story_error_body() })}
        />
    </div>
    <Toaster
        direction={getTextDirection()}
        label={m.toast_notifications()}
        closeLabel={m.toast_close()}
        clearAllLabel={m.toast_clear_all()}
    />
{/snippet}

<!-- A task that the user started is complete. A URL body stays on one line and keeps the left-to-right order. -->
<Story
    name="Success"
    play={async ({ canvas, userEvent }) => {
        const { card, region } = await showToast(canvas, userEvent, m.toast_story_show_success());
        await waitFor(() => expect(within(card).getByText(m.toast_story_success())).toBeVisible());
        const url = within(card).getByText(exampleUrl);
        await expect(url).toHaveStyle({ direction: "ltr" });
        // The URL is longer than the card, so the card cuts it.
        await expect(url.scrollWidth).toBeGreaterThan(url.clientWidth);
        await userEvent.click(region.getByRole("button", { name: m.toast_close() }));
        await waitFor(() => expect(card).not.toBeInTheDocument());
    }}
/>

<!-- A change that is not the result of a task, for example a change of mode. -->
<Story
    name="Info"
    play={async ({ canvas, userEvent }) => {
        const { card, region } = await showToast(canvas, userEvent, m.toast_story_show_info());
        await waitFor(() => expect(within(card).getByText(m.toast_story_info())).toBeVisible());
        await expect(region.queryByRole("button", { name: m.toast_clear_all() })).toBeNull();
    }}
/>

<!-- An operation failed. The error has a default icon in the danger color. -->
<Story
    name="Error"
    exportName="ErrorState"
    play={async ({ canvas, userEvent }) => {
        const { card } = await showToast(canvas, userEvent, m.toast_story_show_error());
        await expect(card).toHaveAttribute("data-type", "error");
        await waitFor(() => expect(within(card).getByText(m.toast_story_error())).toBeVisible());
        await waitFor(() => expect(within(card).getByText(m.toast_story_error_body())).toBeVisible());
        await expect(card.querySelector("[data-icon] svg")).toBeInTheDocument();
    }}
/>

<!-- Two toasts overlap. A hover opens the stack and shows the Clear all button above it. -->
<Story
    name="Overlapping stack"
    play={async ({ canvas, userEvent }) => {
        const notifications = within(canvas.getByRole("region", { name: new RegExp(m.toast_notifications(), "u") }));
        await userEvent.click(canvas.getByRole("button", { name: m.toast_story_show_error() }));
        await userEvent.click(canvas.getByRole("button", { name: m.toast_story_show_success() }));
        await waitFor(() => expect(notifications.getAllByRole("listitem")).toHaveLength(2));

        // The rear card hides its content while the stack is closed.
        await waitFor(() => expect(notifications.getByText(m.toast_story_error_body())).not.toBeVisible());
        await userEvent.hover(notifications.getByText(m.toast_story_success()));
        await waitFor(() => expect(notifications.getByText(m.toast_story_error_body())).toBeVisible());

        // No card covers the Clear all button, so the user can press it.
        const clearAll = notifications.getByRole("button", { name: m.toast_clear_all() });
        const bounds = clearAll.getBoundingClientRect();
        const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
        await expect(clearAll.contains(hit)).toBe(true);
        await userEvent.click(clearAll);
        await waitFor(() => expect(notifications.queryAllByRole("listitem")).toHaveLength(0));
    }}
/>
