<script lang="ts" module>
import type { BareHover } from "../base/button.styles.js";
import type { ActionButtonProps } from "../base/button_base.svelte";

export type QuaternaryButtonProps = ActionButtonProps & {
    /**
     * If `true`, the button has no hover background. `bareHover` gives the hover effect.
     * Use it for icon-only buttons in a dense toolbar.
     */
    bare?: boolean;
    /**
     * The hover effect of a `bare` button. Without `bare`, this prop has no effect.
     * - Not set: the button keeps the hover of the registry ghost button, without its background. The icon takes the
     *   foreground color.
     * - `scale`: the icon grows a little.
     * - `color`: the icon shows the accent color of the theme.
     * - `none`: the button adds no effect, and the icon keeps its color. Use it for an icon that has its own hover
     *   animation.
     */
    bareHover?: BareHover;
};
</script>

<!--
@component
The button of the lowest-emphasis action, for example Copy link.
Use `bare` for an icon-only button in a dense toolbar.
-->

<script lang="ts">
import { bareIconButtonStyle } from "../base/button.styles.js";
import ButtonBase from "../base/button_base.svelte";

let { bare = false, bareHover, class: className, ...props }: QuaternaryButtonProps = $props();
</script>

<ButtonBase {...props} class={[bare && bareIconButtonStyle(bareHover), className]} variant="ghost" />
