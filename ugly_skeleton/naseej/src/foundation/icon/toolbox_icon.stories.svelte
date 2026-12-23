<script module lang="ts">
import { defineMeta } from "@storybook/svelte-vite";
import { expect, waitFor, within } from "storybook/test";
import { QuaternaryButton } from "../button/index.js";
import ToolboxIcon from "./toolbox_icon.svelte";
import { STROKE } from "./toolbox_icon_paths.js";
import { hugeicon, ToolCaseIcon } from "../../vendor/hugeicons/index.js";
import { m } from "../../paraglide/messages.js";

const ReferenceIcon = hugeicon(ToolCaseIcon);
const samples = [
    { Icon: ReferenceIcon, name: "ToolCaseIcon" },
    { Icon: ToolboxIcon, name: "ToolboxIcon" },
];

const { Story } = defineMeta({
    component: ToolboxIcon,
    render: template,
    tags: ["autodocs", "!dev"],
    title: "Naseej/Foundation/Icon/Toolbox",
});

function shapeOf(button: HTMLElement, part: "case" | "star" | "circle") {
    const shape = button.querySelector<SVGGraphicsElement>(`[data-part="${part}"]`);
    if (!shape) throw new Error(`The toolbox has no ${part}.`);
    return shape;
}

// Both tools must cross the rim so the front of the case still covers part of each tool.
async function expectLift(button: HTMLElement, rest: number[], rim: number) {
    await waitFor(() => {
        const shape = shapeOf(button, "star");
        const transform = shape.getCTM();
        if (!transform) throw new Error("The star has no position.");
        const star = shape.getBoundingClientRect();
        const circle = shapeOf(button, "circle").getBoundingClientRect();
        expect(Math.abs(Math.atan2(transform.b, transform.a))).toBeGreaterThan(Math.PI / 2);
        expect(star.top + star.height / 2).toBeLessThan(rest[0]);
        expect(circle.top + circle.height / 2).toBeLessThan(rest[1]);
        for (const tool of [star, circle]) {
            expect(tool.top).toBeLessThan(rim);
            expect(tool.bottom).toBeGreaterThan(rim);
        }
        expect(shapeOf(button, "case").getBoundingClientRect().top).toBe(rim);
    });
}

function contents(button: HTMLElement) {
    return [shapeOf(button, "star"), shapeOf(button, "circle")].map((shape) => {
        const { top, height } = shape.getBoundingClientRect();
        return top + height / 2;
    });
}
</script>

{#snippet template()}
    <QuaternaryButton
        icon={ToolboxIcon}
        label={m.primary_sidebar_library_settings()}
        size="sm"
        bare
        bareHover="color"
    />
{/snippet}

<!-- The toolbox rests in the Library Settings button. -->
<Story name="Library Settings" />

<!-- Compare the two icons at the reference size of 24 px and in the sidebar button. -->
<Story
    name="ToolCaseIcon reference"
    play={async ({ canvas }) => {
        const [reference, toolbox] = canvas.getAllByRole("figure");
        const original = reference.querySelector("svg");
        const actual = toolbox.querySelector("svg");
        const referenceButton = within(reference).getByRole("button", { name: m.primary_sidebar_library_settings() });
        const toolboxButton = within(toolbox).getByRole("button", { name: m.primary_sidebar_library_settings() });
        const originalInButton = referenceButton.querySelector("svg");
        const actualInButton = toolboxButton.querySelector("svg");
        if (!original || !actual || !originalInButton || !actualInButton) throw new Error("A toolbox icon is missing.");
        // The SVG and the case must occupy the same space as the reference in each context.
        for (const [sample, expected] of [
            [actual, original],
            [actualInButton, originalInButton],
        ]) {
            await expect(sample.getBoundingClientRect().width).toBe(expected.getBoundingClientRect().width);
            await expect(sample.getBoundingClientRect().height).toBe(expected.getBoundingClientRect().height);
        }
        // The filled case covers the area of a `STROKE` line on the reference case: half a stroke past each side.
        const scale = originalInButton.getBoundingClientRect().width / originalInButton.viewBox.baseVal.width;
        const referenceCase = originalInButton.querySelectorAll("path")[1];
        if (!referenceCase) throw new Error("The reference icon has no case.");
        await expect(shapeOf(toolboxButton, "case").getBoundingClientRect().width).toBeCloseTo(
            (referenceCase.getBBox().width + STROKE) * scale,
            1,
        );
        // Each part is a filled shape with no stroke.
        for (const part of ["case", "star", "circle"] as const) {
            const style = getComputedStyle(shapeOf(toolboxButton, part));
            await expect(style.stroke).toBe("none");
            await expect(style.fill).not.toBe("none");
        }
    }}
>
    {#snippet template()}
        <div class="grid grid-cols-[repeat(auto-fill,6rem)] items-start gap-6">
            {#each samples as { Icon, name } (name)}
                <figure class="grid w-24 justify-items-center gap-2">
                    <figcaption>{name}</figcaption>
                    <Icon width={24} height={24} />
                    <QuaternaryButton
                        icon={Icon}
                        label={m.primary_sidebar_library_settings()}
                        size="sm"
                        bare
                        bareHover="color"
                    />
                </figure>
            {/each}
        </div>
    {/snippet}
</Story>

<!-- On hover, the icon takes the theme accent color. The star spins and both tools stay partly in the case. -->
<Story
    name="The tools rise on hover"
    play={async ({ canvas, canvasElement }) => {
        if (import.meta.env.MODE !== "test" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const { userEvent } = await import("vitest/browser");
        const button = canvas.getByRole("button", { name: m.primary_sidebar_library_settings() });
        await userEvent.hover(canvasElement, { position: { x: 1, y: 1 } });
        const rest = contents(button);
        const rim = shapeOf(button, "case").getBoundingClientRect().top;
        await userEvent.hover(button);
        await expectLift(button, rest, rim);
        await userEvent.hover(canvasElement, { position: { x: 1, y: 1 } });
        await waitFor(() => expect(contents(button)).toEqual(rest));
    }}
/>

<!-- Keyboard focus reveals the same shapes. They return when focus leaves the button. -->
<Story
    name="The tools rise on keyboard focus"
    play={async ({ canvas, userEvent }) => {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const button = canvas.getByRole("button", { name: m.primary_sidebar_library_settings() });
        const rest = contents(button);
        const rim = shapeOf(button, "case").getBoundingClientRect().top;
        await userEvent.tab();
        await expect(button).toHaveFocus();
        await expectLift(button, rest, rim);
        await userEvent.tab();
        await waitFor(() => expect(contents(button)).toEqual(rest));
    }}
/>

<!-- With reduced motion, the tools stay in the case for both pointer and keyboard input. -->
<Story
    name="The tools stay in the case with reduced motion"
    play={async ({ canvas, canvasElement, userEvent }) => {
        if (import.meta.env.MODE !== "test") return;
        const { commands, userEvent: pointer } = await import("vitest/browser");
        await commands.setReducedMotion("reduce");
        try {
            const button = canvas.getByRole("button", { name: m.primary_sidebar_library_settings() });
            const icon = button.querySelector("svg");
            const rest = contents(button);
            await pointer.hover(button);
            await expect(contents(button)).toEqual(rest);
            await expect(icon?.getAnimations({ subtree: true })).toHaveLength(0);
            await pointer.hover(canvasElement, { position: { x: 1, y: 1 } });
            await userEvent.tab();
            await expect(button).toHaveFocus();
            await expect(contents(button)).toEqual(rest);
            await expect(icon?.getAnimations({ subtree: true })).toHaveLength(0);
        } finally {
            await commands.setReducedMotion(null);
        }
    }}
/>
