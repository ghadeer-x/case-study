/**
 * The adapter for `bits-ui`. Naseej imports a `bits-ui` part directly only from this module.
 *
 * Use this adapter only if no shadcn-svelte file in `vendor/shadcn` gives the part with the necessary behavior.
 * Example: the shadcn `command-input` and `command-item` use `left` and `right` classes and a hidden check icon, so
 * `foundation/command_palette` uses the `Command` parts of `bits-ui` directly.
 *
 * To use another `bits-ui` part in Naseej, export it here first.
 */
export { Collapsible, Command } from "bits-ui";
