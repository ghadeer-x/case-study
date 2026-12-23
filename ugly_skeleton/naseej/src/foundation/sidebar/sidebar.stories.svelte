<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, fireEvent, fn } from "storybook/test";
import { markIcon } from "../icon/index.js";
import * as Sidebar from "./index.js";
import { m } from "../../paraglide/messages.js";

const { Story } = defineMeta({
    component: Sidebar.Root,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Sidebar",
});

const onWidthChange = fn();
const onResizeChange = fn();
const onShowPage = fn();
// Sample page numbers from the Learning Space.
const pageNumbers = [11, 12, 13, 14, 15];
</script>

<!-- The panel gives its content a named region and its divider a keyboard action. -->
<Story
    name="The arrow keys resize the panel"
    play={async ({ canvas, userEvent }) => {
        const panel = canvas.getByRole("complementary", { name: m.workbench_toggle_primary_sidebar() });
        await expect(panel).toHaveTextContent(m.workbench_pages());
        const divider = canvas.getByRole("separator", { name: m.primary_sidebar_resize() });
        // A pointer can drag the divider along the full height of the panel.
        await expect(divider.getBoundingClientRect().height).toBe(panel.getBoundingClientRect().height);
        await expect(divider).not.toBeVisible();
        await userEvent.hover(divider);
        await expect(divider).not.toBeVisible();
        await userEvent.tab();
        await expect(divider).toHaveFocus();
        await expect(divider).toBeVisible();
        await userEvent.keyboard("{ArrowRight}");
        await expect(onWidthChange).toHaveBeenLastCalledWith(17);
        await expect(divider).toHaveAttribute("aria-controls", panel.id);
    }}
>
    {#snippet template()}
        <div class="relative h-48 w-64">
            <Sidebar.Root
                id="sidebar_example"
                side="left"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                {onWidthChange}
            >
                <Sidebar.Content>
                    <p>{m.workbench_pages()}</p>
                </Sidebar.Content>
            </Sidebar.Root>
        </div>
    {/snippet}
</Story>

<!-- A drag on the right divider uses the physical pointer direction and stays within the width limits. -->
<Story
    name="A drag on the right divider stays in the limits"
    play={async ({ canvas }) => {
        const divider = canvas.getByRole("separator", { name: m.primary_sidebar_resize() });
        await fireEvent.pointerDown(divider, { button: 0, pointerId: 1, clientX: 250 });
        await fireEvent.pointerMove(divider, { pointerId: 1, clientX: 0 });
        await expect(onResizeChange).toHaveBeenLastCalledWith(24);
        await fireEvent.pointerMove(divider, { pointerId: 1, clientX: 500 });
        await expect(onResizeChange).toHaveBeenLastCalledWith(12);
        await fireEvent.pointerUp(divider, { pointerId: 1 });
    }}
>
    {#snippet template()}
        <div class="relative h-48 w-64">
            <Sidebar.Root
                id="sidebar_right_example"
                side="right"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                onWidthChange={onResizeChange}
            />
        </div>
    {/snippet}
</Story>

<!-- The header stays above the content when the content scrolls. -->
<Story
    name="The header stays above the scroll area"
    play={async ({ canvas }) => {
        const header = canvas.getByText(m.topbar_search());
        const content = canvas.getByText(m.workbench_pages());
        const scrollArea = content.parentElement;
        if (!scrollArea) throw new Error("The scroll area is missing.");
        scrollArea.scrollTop = scrollArea.scrollHeight;
        await expect(header).toBeVisible();
        await expect(scrollArea.contains(header)).toBe(false);
    }}
>
    {#snippet template()}
        <div class="relative h-48 w-64">
            <Sidebar.Root
                id="sidebar_header_example"
                side="left"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                {onWidthChange}
            >
                <Sidebar.Header>
                    <!-- This text acts for the controls that a caller puts in the header. -->
                    <p>{m.topbar_search()}</p>
                </Sidebar.Header>
                <Sidebar.Content>
                    <p class="h-96">{m.workbench_pages()}</p>
                </Sidebar.Content>
            </Sidebar.Root>
        </div>
    {/snippet}
</Story>

<!-- The footer stays below the content when the content scrolls. -->
<Story
    name="The footer stays below the scroll area"
    play={async ({ canvas }) => {
        const footer = canvas.getByText(m.workbench_spaces());
        const content = canvas.getByText(m.workbench_pages());
        const scrollArea = content.parentElement;
        if (!scrollArea) throw new Error("The scroll area is missing.");
        await expect(footer).toBeVisible();
        await expect(scrollArea.contains(footer)).toBe(false);
    }}
>
    {#snippet template()}
        <div class="relative h-48 w-64">
            <Sidebar.Root
                id="sidebar_footer_example"
                side="left"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                {onWidthChange}
            >
                <Sidebar.Content>
                    <p class="h-96">{m.workbench_pages()}</p>
                </Sidebar.Content>
                <Sidebar.Footer>
                    <!-- This text acts for the controls that a caller puts in the footer. -->
                    <p>{m.workbench_spaces()}</p>
                </Sidebar.Footer>
            </Sidebar.Root>
        </div>
    {/snippet}
</Story>

<!-- In a short sidebar, five page links fit above the lower edge. -->
<Story
    name="Five page links fit without a scroll"
    play={async ({ canvas }) => {
        const scrollArea = canvas.getByRole("list").parentElement;
        if (!scrollArea) throw new Error("The page list has no scroll area.");
        await expect(canvas.getAllByRole("link")).toHaveLength(5);
        // The last page is available without a scroll at this height.
        await expect(scrollArea.scrollHeight).toBeLessThanOrEqual(scrollArea.clientHeight);
    }}
>
    {#snippet template()}
        <div class="relative h-43 w-64">
            <Sidebar.Root
                id="sidebar_compact_pages_example"
                side="left"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                {onWidthChange}
            >
                <Sidebar.Content>
                    <Sidebar.Group class="p-0">
                        <Sidebar.List>
                            {#each pageNumbers as number (number)}
                                <Sidebar.Link
                                    href={`#page_${number}`}
                                    label={`Page ${number} in Learning`}
                                    icon={markIcon("&")}
                                    active={number === 13}
                                />
                            {/each}
                        </Sidebar.List>
                    </Sidebar.Group>
                </Sidebar.Content>
            </Sidebar.Root>
        </div>
    {/snippet}
</Story>

<!-- A list of links. The active link has the highlight of a link under the pointer, and tells that it is the current page. -->
<Story
    name="The active link is the current page"
    play={async ({ canvas }) => {
        const active = canvas.getByRole("link", { name: "Second page" });
        await expect(active).toHaveAttribute("aria-current", "page");
        await expect(canvas.getByRole("link", { name: "First page" })).not.toHaveAttribute("aria-current");
    }}
>
    {#snippet template()}
        <div class="relative h-48 w-64">
            <Sidebar.Root
                id="sidebar_links_example"
                side="left"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                {onWidthChange}
            >
                <Sidebar.Content>
                    <!-- Sample data. The titles are as a user wrote them. -->
                    <Sidebar.List>
                        <Sidebar.Link href="#first" label="First page" icon={markIcon("&")} />
                        <Sidebar.Link href="#second" label="Second page" icon={markIcon("&")} active />
                    </Sidebar.List>
                </Sidebar.Content>
            </Sidebar.Root>
        </div>
    {/snippet}
</Story>

<!-- A button row does an action in the same place. It has the look of a link, and the active button is the current item. -->
<Story
    name="A button row does its action and shows the current item"
    play={async ({ canvas }) => {
        const second = canvas.getByRole("button", { name: "Second side page" });
        await expect(second).toHaveAttribute("aria-current", "true");
        await expect(canvas.getByRole("button", { name: "First side page" })).not.toHaveAttribute("aria-current");
        await fireEvent.click(canvas.getByRole("button", { name: "First side page" }));
        await expect(onShowPage).toHaveBeenCalledWith("first");
    }}
>
    {#snippet template()}
        <div class="relative h-48 w-64">
            <Sidebar.Root
                id="sidebar_buttons_example"
                side="left"
                label={m.workbench_toggle_primary_sidebar()}
                dividerLabel={m.primary_sidebar_resize()}
                width={16}
                {onWidthChange}
            >
                <Sidebar.Content>
                    <!-- Sample data. The titles are as a user wrote them. -->
                    <Sidebar.List>
                        <Sidebar.Button
                            label="First side page"
                            icon={markIcon("&")}
                            onclick={() => onShowPage("first")}
                        />
                        <Sidebar.Button
                            label="Second side page"
                            icon={markIcon("&")}
                            active
                            onclick={() => onShowPage("second")}
                        />
                    </Sidebar.List>
                </Sidebar.Content>
            </Sidebar.Root>
        </div>
    {/snippet}
</Story>
