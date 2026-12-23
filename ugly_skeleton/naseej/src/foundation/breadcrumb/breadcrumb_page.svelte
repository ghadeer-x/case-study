<!--
@component
The current page in a breadcrumb list. It is plain text with `aria-current="page"`.

This component does not use the shadcn `breadcrumb-page`. That component sets `role="link"` and `aria-disabled="true"`
on a `<span>`, so a screen reader announces a link that the user cannot focus or open. This component keeps the same
`data-slot` and classes, and uses only `aria-current`.
-->
<script lang="ts">
import type { HTMLAttributes } from "svelte/elements";
import { cn, type WithElementRef } from "../../vendor/shadcn/utils.js";

let {
    ref = $bindable(null),
    class: className,
    children,
    ...props
}: WithElementRef<HTMLAttributes<HTMLSpanElement>> = $props();
</script>

<span
    bind:this={ref}
    data-slot="breadcrumb-page"
    aria-current="page"
    class={cn("text-foreground font-normal", className)}
    {...props}
>
    {@render children?.()}
</span>
