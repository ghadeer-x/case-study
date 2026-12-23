/**
 * The Naseej key caps. Application code imports them only from this module.
 *
 * `KeyCaps` shows one shortcut as key caps. The module does not export the shadcn `Kbd` and `KbdGroup` parts
 * directly, because `KeyCaps` sets the a27 colors and the gap between the strokes of a sequence.
 */
export { default as KeyCaps } from "./key_caps.svelte";
