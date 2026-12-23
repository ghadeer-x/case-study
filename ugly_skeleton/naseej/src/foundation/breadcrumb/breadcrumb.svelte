<!--
@component
The breadcrumb landmark. It shows the path from the top level to the current page.

`label` is necessary. The shadcn component uses the fixed English label "breadcrumb", so give a translated label,
for example `m.topbar_breadcrumbs()`.
-->
<script lang="ts">
import type { ComponentProps } from "svelte";
import { Breadcrumb } from "../../vendor/shadcn/components/ui/breadcrumb/index.js";

let {
    label,
    ...props
}: Omit<ComponentProps<typeof Breadcrumb>, "aria-label"> & {
    /** The accessible name of the landmark, in the current locale. */
    label: string;
} = $props();
</script>

<Breadcrumb aria-label={label} {...props} />
