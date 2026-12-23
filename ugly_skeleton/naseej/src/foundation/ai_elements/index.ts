/**
 * Composable AI interface parts modeled on shadcn-svelte AI Elements (`message`, `prompt-input`,
 * `suggestion`, `tool`, `chain-of-thought`, `sources`, `inline-citation`, `confirmation`,
 * `model-selector`), plus `MaskedText` for highlighting PIIBlock tokens. Built on Naseej's
 * vendored shadcn primitives, a27 theme tokens, and icon catalog with RTL support.
 * @module
 */
export { default as ChainOfThought, type ChainStep } from "./chain_of_thought.svelte";
export { default as Confirmation, type ConfirmationField, type ConfirmationState } from "./confirmation.svelte";
export { default as MaskedText } from "./masked_text.svelte";
export { default as Message } from "./message.svelte";
export { default as ModelSelector, type SelectorOption } from "./model_selector.svelte";
export { default as PromptInput } from "./prompt_input.svelte";
export { default as Sources, type SourceItem } from "./sources.svelte";
export { default as Suggestions, type SuggestionItem } from "./suggestions.svelte";
export { default as Tool, type ToolStatus } from "./tool.svelte";
