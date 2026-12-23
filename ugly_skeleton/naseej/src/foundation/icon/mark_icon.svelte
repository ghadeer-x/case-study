<!--
@component
An icon from a text mark, for example a symbol that the user selected for a record.
It has the size of a Hugeicons icon, so a Naseej button shows it in the same place as an icon.

Do not use this component directly. Use `markIcon(mark)` from the icon catalog.
-->
<script lang="ts">
let { mark }: { mark: string } = $props();
</script>

<span aria-hidden="true" class="grid size-4 min-w-4 place-items-center text-sm leading-none">{mark}</span>
