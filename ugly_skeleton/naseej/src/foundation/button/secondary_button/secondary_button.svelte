<script lang="ts" module>
import type { ActionButtonProps } from "../base/button_base.svelte";

export type SecondaryButtonProps = ActionButtonProps;
</script>

<!--
@component
The button of the alternative to the main action, for example Cancel.
-->

<script lang="ts">
import ButtonBase from "../base/button_base.svelte";

const props: SecondaryButtonProps = $props();
</script>

<ButtonBase {...props} variant="secondary" />
