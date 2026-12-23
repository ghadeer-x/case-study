<script lang="ts" module>
import type { ActionButtonProps } from "../base/button_base.svelte";

export type TertiaryButtonProps = ActionButtonProps;
</script>

<!--
@component
The button of a lower-emphasis action, for example Preview.
-->

<script lang="ts">
import ButtonBase from "../base/button_base.svelte";

const props: TertiaryButtonProps = $props();
</script>

<ButtonBase {...props} variant="outline" />
