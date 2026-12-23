<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, fn } from "storybook/test";
import { RailButton, type RailButtonProps } from "../index.js";
import { LayersIcon, SearchIcon } from "../../icon/index.js";
import { m } from "../../../paraglide/messages.js";

const { Story } = defineMeta({
    argTypes: {
        pressed: { control: "boolean", table: { defaultValue: { summary: "false" } } },
        state: {
            control: "inline-radio",
            options: ["active", "disabled", "loading"],
            table: { defaultValue: { summary: "active" } },
        },
    },
    args: { onclick: fn() },
    component: RailButton,
    parameters: { docs: { controls: { include: ["pressed", "state", "class", "style"] } } },
    play: async ({ args, canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole("button", { name: m.search() }));
        await expect(args.onclick).toHaveBeenCalledOnce();
    },
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Button/Rail",
});
</script>

<!-- The template reads the label when the story renders, so the label follows the Language menu. The frame is a rail. -->
{#snippet template(args: Omit<RailButtonProps, "label" | "icon">)}
    <div class="grid w-20 gap-2">
        <RailButton {...args} label={m.search()} icon={SearchIcon} />
    </div>
{/snippet}

<!-- A section that is not current. The hover shows the selected fill at half. -->
<Story name="Not pressed" />

<!-- The current section. The button has the selected fill, and assistive technology reads it as pressed. -->
<Story
    name="Pressed"
    args={{ pressed: true }}
    play={async ({ canvas }) => {
        await expect(canvas.getByRole("button", { name: m.search() })).toHaveAttribute("aria-pressed", "true");
    }}
/>

<!-- A rail with two sections. Only the current section is pressed. -->
<Story
    name="A rail with two sections"
    play={async ({ args, canvas, userEvent }) => {
        await expect(canvas.getByRole("button", { name: m.search() })).toHaveAttribute("aria-pressed", "true");
        await expect(canvas.getByRole("button", { name: m.rail_story_layers() })).toHaveAttribute(
            "aria-pressed",
            "false",
        );
        await userEvent.click(canvas.getByRole("button", { name: m.rail_story_layers() }));
        await expect(args.onclick).toHaveBeenCalledOnce();
    }}
>
    {#snippet template(args)}
        <div class="grid w-20 gap-2">
            <RailButton label={m.search()} icon={SearchIcon} pressed />
            <RailButton {...args} label={m.rail_story_layers()} icon={LayersIcon} />
        </div>
    {/snippet}
</Story>
