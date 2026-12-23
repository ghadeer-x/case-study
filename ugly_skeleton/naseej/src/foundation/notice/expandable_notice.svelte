<!--
@component
A full-width notice that shows its details in place. The summary opens with a mouse hover, a tap, Enter, or Space.
The details stay open while the pointer or focus is inside. Escape closes the notice.
The summary has fully rounded ends. On hover, it uses the medium corner radius.

Rules:
- Use the summary as the accessible name of the group. (Workbench/Sidebar story "The notice follows the current Space")
-->
<script lang="ts">
import type { Snippet } from "svelte";
import { Collapsible } from "../../vendor/bits_ui/index.js";

let {
    summary,
    children,
}: {
    /** The short text on the summary button. */
    summary: string;
    /** The details and controls below the summary. */
    children: Snippet;
} = $props();

let open = $state(false);
let notice = $state<HTMLElement | null>(null);
let trigger = $state<HTMLButtonElement | null>(null);
let mouseInside = false;

function enter(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    mouseInside = true;
    open = true;
}

function leave(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    mouseInside = false;
    if (!notice?.contains(notice.ownerDocument.activeElement)) open = false;
}

function focusOut(event: FocusEvent) {
    if (mouseInside || (event.relatedTarget instanceof Node && notice?.contains(event.relatedTarget))) return;
    open = false;
}

function handleEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || !open) return;
    event.preventDefault();
    if (notice?.contains(notice.ownerDocument.activeElement)) trigger?.focus();
    open = false;
}
</script>

<!-- A hover can open the notice while the keyboard focus is elsewhere. -->
<svelte:document onkeydown={(event) => mouseInside && handleEscape(event)} />

<Collapsible.Root
    bind:ref={notice}
    bind:open
    class="w-full min-w-0 overflow-hidden rounded-full border border-ui-hairline bg-transparent text-ui-primary hover:rounded-md data-[state=open]:rounded-md data-[state=open]:bg-ui-canvas"
    onpointerenter={enter}
    onpointerleave={leave}
    onfocusout={focusOut}
    onkeydown={handleEscape}
>
    {#snippet child({ props })}
        <fieldset {...props} aria-label={summary}>
            <Collapsible.Trigger
                bind:ref={trigger}
                class="block min-h-6 w-full rounded-full px-2 text-center text-xs hover:rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
                {summary}
            </Collapsible.Trigger>
            <!-- Bits UI measures the details. The Tailwind animations use that height to make room in the layout. -->
            <Collapsible.Content
                inert={!open}
                class="overflow-hidden motion-safe:data-[state=open]:animate-collapsible-down motion-safe:data-[state=closed]:animate-collapsible-up"
            >
                <div class="border-t border-ui-hairline p-2">
                    {@render children()}
                </div>
            </Collapsible.Content>
        </fieldset>
    {/snippet}
</Collapsible.Root>
