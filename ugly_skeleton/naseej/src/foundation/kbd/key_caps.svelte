<!--
@component
The key caps of one shortcut, for example ⌘ K or G then H.

- Give one list of caps for each stroke. A sequence has two lists, and a small gap separates them.
- The caller makes the caps for the platform, so this part shows ⌘ or Ctrl as it gets them.
- The caps are text in `<kbd>` elements, so a screen reader reads the shortcut.
-->
<script lang="ts">
import { Kbd, KbdGroup } from "../../vendor/shadcn/components/ui/kbd/index.js";

let {
    strokes,
    class: className,
}: {
    /** The caps of each stroke, in order, for example `[["⌘", "K"]]` or `[["G"], ["H"]]`. */
    strokes: readonly (readonly string[])[];
    class?: string | undefined;
} = $props();
</script>

<!-- A shortcut reads from left to right in all locales, the same as the keyboard. -->
<span dir="ltr" class={["inline-grid auto-cols-max grid-flow-col items-center gap-1.5", className]}>
    {#each strokes as caps, index (index)}
        <KbdGroup class="gap-0.5">
            {#each caps as cap, capIndex (capIndex)}
                <Kbd class="bg-ui-surface-2 text-ui-secondary">{cap}</Kbd>
            {/each}
        </KbdGroup>
    {/each}
</span>
