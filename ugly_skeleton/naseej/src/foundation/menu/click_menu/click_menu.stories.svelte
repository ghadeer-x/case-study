<script module lang="ts">
  import { ContentButton } from '../../button/index.js'
import { defineMeta } from "@storybook/svelte-vite";
import { expect, waitFor, within } from "storybook/test";
import type { ComponentProps } from "svelte";
import { ClickMenu } from "../index.js";
import { m } from "../../../paraglide/messages.js";
import { getLocale } from "../../../paraglide/runtime.js";

/** The text of the row that shows the other links. */
function moreLabel(count: number) {
    return m.menu_story_more({ count: count.toLocaleString(getLocale()) });
}

// Sample data: 45 links. The menu opens with five of them.
const manyLinks = Array.from({ length: 45 }, (_, index) => ({
    href: `#item_${index + 1}`,
    title: `Item ${index + 1}`,
}));

/** Examines that the menu is below its trigger, fits in the window, and has rows of one height. */
async function expectFittedBelow(menu: HTMLElement, trigger: HTMLElement, rows: HTMLElement[]) {
    const box = menu.getBoundingClientRect();
    await expect(box.top).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom);
    await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    const heights = new Set(rows.map((row) => Math.round(row.getBoundingClientRect().height)));
    await expect(heights.size).toBe(1);
}

// The link titles and the menu name are sample data, not translated product text.
const { Story } = defineMeta({
    args: {
        currentHref: "#projects",
        label: "Places",
        links: [
            { href: "#inbox", title: "Inbox" },
            { href: "#projects", title: "Projects" },
            { href: "#archive", title: "Archive" },
        ],
        moreLabel,
    },
    component: ClickMenu,
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Menu/Click Menu",
});
</script>

{#snippet template(args: Omit<ComponentProps<typeof ClickMenu>, "trigger">)}
    <ClickMenu {...args}>
        {#snippet trigger(props)}
            <ContentButton {...props}>Open</ContentButton>
        {/snippet}
    </ClickMenu>
{/snippet}

<!-- A menu of links that all users can open: with a click, a touch, or the Enter key. -->
<Story
    name="Default"
    play={async ({ canvas, userEvent }) => {
        const trigger = canvas.getByRole("button", { name: "Open" });
        await expect(trigger).toHaveAttribute("aria-haspopup", "menu");

        trigger.focus();
        await userEvent.keyboard("{Enter}");
        const menu = await canvas.findByRole("menu", { name: "Places" });
        const items = within(menu).getAllByRole("menuitem");
        // The menu keeps the given order, and it marks the current location.
        await expect(items.map((item) => item.getAttribute("href"))).toEqual(["#inbox", "#projects", "#archive"]);
        await expect(items[1]).toHaveAttribute("aria-current", "page");
        await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));

        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
        await expect(trigger).toHaveFocus();
    }}
/>

<!--
A long menu opens with five links and a row with the number of the other links. The row shows all links in the same
menu, beside its trigger. The menu fits in the window, its rows keep their height, and the list scrolls.
-->
<Story
    name="A long menu opens with a short list"
    args={{ currentHref: undefined, links: manyLinks }}
    play={async ({ canvas, userEvent }) => {
        const trigger = canvas.getByRole("button", { name: "Open" });
        await userEvent.click(trigger);
        const menu = await canvas.findByRole("menu", { name: "Places" });
        await expect(within(menu).getAllByRole("menuitem")).toHaveLength(6);

        await userEvent.click(within(menu).getByRole("menuitem", { name: moreLabel(40) }));
        const rows = within(menu).getAllByRole("menuitem");
        await expect(rows).toHaveLength(45);
        await expect(within(menu).queryByRole("menuitem", { name: moreLabel(40) })).toBeNull();
        await expectFittedBelow(menu, trigger, rows);

        // The next opening starts with the short list again.
        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
        await userEvent.click(trigger);
        const again = await canvas.findByRole("menu", { name: "Places" });
        await expect(within(again).getAllByRole("menuitem")).toHaveLength(6);
    }}
/>

<!-- With the keyboard, Enter on the row shows all links. Focus goes to the first link that the row adds. -->
<Story
    name="Enter on the row moves focus to the first added link"
    args={{ currentHref: undefined, links: manyLinks }}
    play={async ({ canvas, userEvent }) => {
        canvas.getByRole("button", { name: "Open" }).focus();
        await userEvent.keyboard("{Enter}");
        const menu = await canvas.findByRole("menu", { name: "Places" });
        await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));
        await userEvent.keyboard("{End}");
        await waitFor(() => expect(within(menu).getByRole("menuitem", { name: moreLabel(40) })).toHaveFocus());
        await userEvent.keyboard("{Enter}");
        await waitFor(() => expect(within(menu).getByRole("menuitem", { name: "Item 6" })).toHaveFocus());
    }}
/>
