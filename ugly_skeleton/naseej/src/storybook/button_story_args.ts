import { DeleteIcon, SearchIcon } from "../foundation/icon/index.js";

/**
 * The controls of the props that all Naseej buttons have. Storybook maps the `icon` option to the icon component, so
 * a story gives the real component to the button and needs no own template.
 */
export const buttonContentArgTypes = {
    class: { control: "text", table: { category: "properties" } },
    icon: {
        control: { labels: { delete: "Delete", none: "None", search: "Search" }, type: "select" },
        mapping: { delete: DeleteIcon, none: undefined, search: SearchIcon },
        options: ["none", "search", "delete"],
        table: { category: "properties" },
    },
    showLabel: { control: "boolean", table: { defaultValue: { summary: "false" } } },
    size: {
        control: "select",
        options: ["xs", "sm", "default", "lg"],
        table: { defaultValue: { summary: "default" } },
    },
    style: { control: "text", table: { category: "properties" } },
} as const;

/** The controls of an action button. They add the intent and the state to the content controls. */
export const actionButtonArgTypes = {
    ...buttonContentArgTypes,
    intent: {
        control: "inline-radio",
        options: ["default", "destructive"],
        table: { defaultValue: { summary: "default" } },
    },
    state: {
        control: "inline-radio",
        options: ["active", "disabled", "loading"],
        table: { defaultValue: { summary: "active" } },
    },
} as const;
