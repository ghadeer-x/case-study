/** A group of panels that the user resizes with a handle between each two panels. */
export { default as Resizable } from "./resizable.svelte";
export { default as ResizableHandle } from "./resizable_handle.svelte";
export { default as ResizablePanel } from "./resizable_panel.svelte";
export {
    createResizableController,
    type ResizableController,
    type ResizableLayoutChangeDetails,
    type ResizableLayoutCommitDetails,
    type ResizableSize,
    type ResizableStorage,
} from "../../vendor/ui_sdk/index.js";
