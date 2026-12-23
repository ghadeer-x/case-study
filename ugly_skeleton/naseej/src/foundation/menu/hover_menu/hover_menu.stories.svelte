<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, fireEvent, waitFor, within } from "storybook/test";
import type { ComponentProps } from "svelte";
import { pastOpenDelay } from "../../../storybook/hover.js";
import { HoverMenu } from "../index.js";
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
    component: HoverMenu,
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Menu/Hover Menu",
});
</script>

{#snippet template(args: Omit<ComponentProps<typeof HoverMenu>, "trigger">)}
    <HoverMenu {...args}>
        {#snippet trigger(props)}
            <a {...props} href="#projects">Projects</a>
        {/snippet}
    </HoverMenu>
{/snippet}

<!--
A pointer shortcut that opens only on a mouse or pen hover. Use it only if each link has a different path for touch
users and keyboard users.
-->
<Story
    name="Default"
    play={async ({ canvas, userEvent }) => {
        const trigger = canvas.getByRole("link", { name: "Projects" });
        await expect(trigger).not.toHaveAttribute("aria-haspopup");

        // Touch and keyboard focus do not open the menu.
        await fireEvent.pointerEnter(trigger, { pointerType: "touch" });
        trigger.focus();
        await pastOpenDelay();
        await expect(canvas.queryByRole("list", { name: "Places" })).toBeNull();

        await userEvent.hover(trigger);
        const menu = await canvas.findByRole("list", { name: "Places" });
        // The menu keeps the given order, and it marks the current location.
        const links = within(menu).getAllByRole("link");
        await expect(links.map((link) => link.getAttribute("href"))).toEqual(["#inbox", "#projects", "#archive"]);
        await expect(links[1]).toHaveAttribute("aria-current", "page");

        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(canvas.queryByRole("list", { name: "Places" })).toBeNull());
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
        const trigger = canvas.getByRole("link", { name: "Projects" });
        await userEvent.hover(trigger);
        const menu = await canvas.findByRole("list", { name: "Places" });
        await expect(within(menu).getAllByRole("link")).toHaveLength(5);

        await userEvent.click(canvas.getByRole("button", { name: moreLabel(40) }));
        const rows = within(menu).getAllByRole("link");
        await expect(rows).toHaveLength(45);
        await expect(canvas.queryByRole("button", { name: moreLabel(40) })).toBeNull();
        const panel = menu.closest<HTMLElement>('[data-slot="hover-card-content"]');
        if (!panel) throw new Error("Fixture failure: the menu has no panel.");
        await expectFittedBelow(panel, trigger, rows);
    }}
/>
