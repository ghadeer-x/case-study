<script lang="ts" module>
import type { ActionButtonProps } from "../base/button_base.svelte";

export type PrimaryButtonProps = ActionButtonProps;
</script>

<!--
@component
The button of the main action of a view. Use a maximum of one in each view.
-->

<script lang="ts">
import ButtonBase from "../base/button_base.svelte";

const props: PrimaryButtonProps = $props();
</script>

<ButtonBase {...props} variant="default" />
