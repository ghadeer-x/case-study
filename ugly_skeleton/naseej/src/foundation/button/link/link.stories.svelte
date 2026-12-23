<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, screen, waitFor } from "storybook/test";
import { buttonContentArgTypes } from "../../../storybook/button_story_args.js";
import { Link, type LinkProps } from "../index.js";
import { ArrowUpIcon } from "../../icon/index.js";
import { m } from "../../../paraglide/messages.js";

const { Story } = defineMeta({
    argTypes: buttonContentArgTypes,
    args: { href: "#storybook-root" },
    component: Link,
    parameters: {
        docs: { controls: { include: ["href", "icon", "showLabel", "size", "class", "style"] } },
    },
    play: async ({ args, canvas }) => {
        await expect(canvas.getByRole("link", { name: m.go_to_top() })).toHaveAttribute("href", args.href);
    },
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Button/Link",
});
</script>

<!-- The template reads the label when the story renders, so the label follows the Language menu. -->
{#snippet template(args: LinkProps)}
    <Link {...args} label={m.go_to_top()} />
{/snippet}

<!-- A text label. Use it to go to a destination. -->
<Story name="Text only" />

<!-- An icon before the label. Use it if the glyph makes the destination easier to find. -->
<Story name="Icon and text" args={{ icon: ArrowUpIcon, showLabel: true }} />

<!-- Only the icon. The label gives the accessible name and the tooltip. -->
<Story
    name="Icon only"
    args={{ icon: ArrowUpIcon }}
    play={async ({ args, canvas, userEvent }) => {
        const link = canvas.getByRole("link", { name: m.go_to_top() });
        await expect(link).toHaveAttribute("href", args.href);
        await userEvent.hover(link);
        // The tooltip is in a portal outside the canvas.
        await expect(await screen.findByRole("tooltip")).toHaveTextContent(m.go_to_top());
        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    }}
/>
