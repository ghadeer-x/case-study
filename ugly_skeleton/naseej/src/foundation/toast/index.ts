/**
 * The Naseej toast messages.
 *
 * - Mount `Toaster` one time, near the root of the app. Give it the direction and the translated labels.
 * - Call `toast.success`, `toast.info`, or `toast.error` with a translated title.
 *   - `success`: a task that the user started is complete.
 *   - `info`: a change that is not the result of a task, for example a change of mode.
 * - Add a translated `body` if the title needs more detail.
 * - Use `body: { url }` to show a URL on one line.
 * - Add an `icon` if the message needs one. An error has a default icon.
 */

export { toast } from "./toast.js";
export { default as Toaster } from "./toaster.svelte";
