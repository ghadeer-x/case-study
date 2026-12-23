import type { ClassValue } from "svelte/elements";
import {
    type ButtonVariant,
    buttonVariants,
    type ButtonSize as ShadcnButtonSize,
} from "../../../vendor/shadcn/components/ui/button/index.js";
import { cn } from "../../../vendor/shadcn/utils.js";

export type ButtonIntent = "default" | "destructive";
export type ActionButtonVariant = Exclude<NonNullable<ButtonVariant>, "destructive" | "link">;
export type ButtonSize = Exclude<NonNullable<ShadcnButtonSize>, `icon${string}`>;

const iconSizes = {
    default: "icon",
    lg: "icon-lg",
    sm: "icon-sm",
    xs: "icon-xs",
} satisfies Record<ButtonSize, Extract<ShadcnButtonSize, `icon${string}`>>;

/**
 * a27 changes to the registry `buttonVariants` classes.
 * `cn` merges these classes after the registry classes, so they replace the registry classes for the same property.
 * Do not edit the registry file. A `shadcn-svelte` update replaces it.
 *
 * - `default`: no change. The registry hover `hover:bg-primary/80` stays.
 * - `secondary`: a translucent fill, so the emphasis stays the same on each surface. It has no border.
 *
 * A hover is the color token of the part with an opacity modifier, as `AGENTS.md` tells. No color token is a hover.
 * - `link`: the link color and a permanent underline, not `text-primary`.
 */
const variantStyles: Record<ActionButtonVariant | "link", string[]> = {
    default: [],
    ghost: [],
    link: ["text-ui-link underline"],
    outline: [],
    secondary: ["bg-ui-selected hover:bg-ui-selected/80 aria-expanded:bg-ui-active"],
};

/** The ghost and outline destructive buttons have no fill. The hover is the destructive color at 10%, as in shadcn. */
const destructiveQuiet = [
    "text-ui-button-destructive hover:text-ui-button-destructive aria-expanded:text-ui-button-destructive",
    "hover:bg-ui-button-destructive/10 aria-expanded:bg-ui-button-destructive/10",
];

const destructiveStyles: Record<ActionButtonVariant, string[]> = {
    default: ["bg-ui-button-destructive text-ui-button-destructive-on-fill hover:bg-ui-button-destructive/80"],
    ghost: [...destructiveQuiet, "dark:hover:bg-ui-button-destructive/10"],
    outline: [...destructiveQuiet, "border-ui-button-destructive bg-transparent"],
    secondary: [
        "border-ui-button-destructive bg-ui-button-destructive-tint text-ui-red-on-tint",
        "hover:bg-ui-button-destructive-tint/80 aria-expanded:bg-ui-button-destructive-tint aria-expanded:text-ui-red-on-tint",
        "dark:hover:bg-ui-button-destructive-tint/80",
    ],
};

/** The registry size of a button. An icon-only button uses the square size. */
function variantSize(size: ButtonSize, iconOnly: boolean): ShadcnButtonSize {
    if (iconOnly) return iconSizes[size];
    return size;
}

export function buttonStyle(
    variant: ActionButtonVariant | "link",
    iconOnly: boolean,
    {
        size = "default",
        intent = "default",
        className,
    }: {
        size?: ButtonSize;
        intent?: ButtonIntent;
        className?: ClassValue | null;
    } = {},
) {
    return cn(
        buttonVariants({ size: variantSize(size, iconOnly), variant }),
        variantStyles[variant],
        intent === "destructive" && variant !== "link" && destructiveStyles[variant],
        className,
    );
}

/** The hover effect of a `bare` icon button. */
export type BareHover = "scale" | "color" | "none";

const BARE_HOVER_STYLES: Record<BareHover, string> = {
    color: "enabled:hover:text-(--theme-calc-accent-seed)",
    none: "hover:text-inherit",
    scale: "enabled:hover:[&_svg]:transform-[scale(1.25)]",
};

/**
 * The `bare` look of an icon button: no hover background. The hover effect replaces the background.
 *
 * - No effect given: a27 adds no effect. The button keeps the rest of the registry ghost hover, so the icon takes
 *   the foreground color.
 * - `scale`: the icon grows a little. A `size-4` icon (1rem) grows to 1.25rem, a step of the spacing scale.
 *   The scale uses `transform` and not the Tailwind `scale-*` utility. The sidebar icon mirrors itself with the CSS
 *   `scale` property, and a `scale-*` utility on the same svg replaces that mirror.
 * - `color`: the icon shows the accent color of the theme.
 * - `none`: the button adds no effect, and the icon keeps its color. Use it for an icon that has its own hover animation.
 *
 * The transition also includes `rotate`, so a caller can add a hover rotation without a second transition class.
 */
export function bareIconButtonStyle(hover?: BareHover) {
    return [
        "hover:bg-transparent dark:hover:bg-transparent",
        "motion-safe:[&_svg]:[transition:transform_var(--motion-duration-fast)_ease-out,rotate_var(--motion-duration-fast)_ease-out]",
        hover && BARE_HOVER_STYLES[hover],
    ];
}

/**
 * The tooltip box.
 *
 * The tooltip only zooms. It has no fade.
 * - The registry fades and zooms from 95%. These classes keep the opacity at 1, and zoom from 0. A zoom from 95% with no
 *   fade shows the full box in the first frame. The zoom origin is the arrow tip, so the tooltip grows out of the
 *   control and shrinks back into it.
 * - The open slides the tooltip 8px away from the control. The close slides it back.
 * - Both use `ease-out`, so each one ends softly. An `ease-in` close ends at its fastest speed, and the last frame looks
 *   like a jump.
 *
 * When the pointer moves to the next control, the next tooltip opens immediately, with `data-state="instant-open"`.
 * With an exit animation, the previous tooltip and its arrow then stay visible next to it for about 200 ms, and they
 * look like a glitch. Thus the exit animation stops only while such a tooltip is on the page.
 * The class must be `!important`. `cn` does not remove the registry `animate-out` class, because `tailwind-merge`
 * does not know the `tw-animate-css` utilities. `animate-out` comes later in the CSS, so it wins without `!important`.
 */
export const buttonTooltipStyle = [
    "rounded-md border border-ui-hairline bg-ui-surface-3 font-light text-ui-primary [corner-shape:squircle]",
    "ease-out [--tw-enter-opacity:1]! [--tw-exit-opacity:1]! [--tw-enter-scale:0]! [--tw-exit-scale:0]!",
    "data-closed:data-[side=bottom]:slide-out-to-top-2 data-closed:data-[side=top]:slide-out-to-bottom-2",
    "data-closed:data-[side=left]:slide-out-to-right-2 data-closed:data-[side=right]:slide-out-to-left-2",
    "[body:has([data-state=instant-open])_&]:data-closed:animate-none!",
].join(" ");

/**
 * The tooltip arrow and the tooltip box show as one shape with one continuous hairline.
 *
 * The arrow is a square that turns 45 degrees. `bits-ui` turns the arrow wrapper for each side,
 * so these classes are correct for all four sides. In the square, the right edge and the bottom edge are the outer edges.
 *
 * - `translate-y`: the center line of the square, between its two side corners, is on the inner edge of the box border.
 * - `clip-path`: removes the half of the square above that line. Thus the arrow border stops on the inner edge
 *   of the box border, and it joins the box border with no gap, no overlap, and no mark in the box.
 * - `border-r border-b`: the hairline only on the two outer edges.
 * - The background covers the box border between the two joins.
 * - `rounded-none rounded-br-xs`: only the tip is round. A round side corner makes a notch at the join.
 * - `size-3`: the square is 12px, not the 10px of the registry.
 */
export const buttonTooltipArrowStyle = [
    "size-3",
    "translate-y-[calc(-50%-1px)] [clip-path:polygon(100%_0,100%_100%,0_100%)]",
    "rounded-none rounded-br-xs border-r border-b border-ui-hairline bg-ui-surface-3",
].join(" ");
