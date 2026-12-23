<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, fn, screen } from "storybook/test";
import { actionButtonArgTypes } from "../../../storybook/button_story_args.js";
import { QuaternaryButton, type QuaternaryButtonProps } from "../index.js";
import { DeleteIcon, SearchIcon } from "../../icon/index.js";
import { m } from "../../../paraglide/messages.js";

const { Story } = defineMeta({
    argTypes: {
        ...actionButtonArgTypes,
        bare: { control: "boolean", table: { defaultValue: { summary: "false" } } },
        bareHover: {
            control: "inline-radio",
            if: { arg: "bare" },
            options: ["scale", "color", "none"],
            table: {
                defaultValue: {
                    detail: "The registry ghost hover, without its background: the icon takes the foreground color.",
                    summary: "undefined",
                },
            },
        },
    },
    args: { onclick: fn() },
    component: QuaternaryButton,
    parameters: {
        docs: {
            controls: {
                include: ["intent", "state", "icon", "showLabel", "size", "bare", "bareHover", "class", "style"],
            },
        },
    },
    play: async ({ args, canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole("button", { name: m.search() }));
        await expect(args.onclick).toHaveBeenCalledOnce();
    },
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Button/Quaternary",
});
</script>

<!-- The template reads the label when the story renders, so the label follows the Language menu. -->
{#snippet template(args: QuaternaryButtonProps)}
    <QuaternaryButton {...args} label={m.search()} />
{/snippet}

<!-- A text label. Use it for the lowest-emphasis action, for example Copy link. -->
<Story name="Text only" />

<!-- An icon before the label. Use it if the glyph makes the action easier to find. -->
<Story name="Icon and text" args={{ icon: SearchIcon, showLabel: true }} />

<!-- Only the icon. The label gives the accessible name and the tooltip. -->
<Story
    name="Icon only"
    args={{ icon: SearchIcon }}
    play={async ({ args, canvas, userEvent }) => {
        const button = canvas.getByRole("button", { name: m.search() });
        await userEvent.tab();
        await expect(button).toHaveFocus();
        // The tooltip is in a portal outside the canvas.
        await expect(await screen.findByRole("tooltip")).toHaveTextContent(m.search());
        await userEvent.click(button);
        await expect(args.onclick).toHaveBeenCalledOnce();
    }}
/>

<!-- A permanent deletion or another loss that the user cannot undo. The emphasis stays quaternary. -->
<Story
    name="Destructive"
    args={{ icon: DeleteIcon, intent: "destructive", showLabel: true }}
    play={async ({ args, canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole("button", { name: m.delete_note() }));
        await expect(args.onclick).toHaveBeenCalledOnce();
    }}
>
    {#snippet template(args)}
        <QuaternaryButton {...args} label={m.delete_note()} />
    {/snippet}
</Story>

<!-- The action is not available. The button does not call `onclick`. -->
<Story
    name="Disabled"
    args={{ state: "disabled" }}
    play={async ({ canvas }) => {
        await expect(canvas.getByRole("button", { name: m.search() })).toBeDisabled();
    }}
/>

<!-- An operation that the application controls is in progress. The button keeps focus and tells that it is busy. -->
<Story
    name="Loading"
    args={{ state: "loading" }}
    play={async ({ args, canvas, userEvent }) => {
        const button = canvas.getByRole("button", { name: m.search() });
        await expect(button).toHaveAttribute("aria-busy", "true");
        await userEvent.tab();
        await expect(button).toHaveFocus();
        await userEvent.click(button);
        await expect(args.onclick).not.toHaveBeenCalled();
    }}
/>

<!-- An icon-only button with no hover background, for a dense toolbar. `bareHover` gives the hover effect. -->
<Story name="Bare" args={{ bare: true, bareHover: "color", icon: SearchIcon }} />
