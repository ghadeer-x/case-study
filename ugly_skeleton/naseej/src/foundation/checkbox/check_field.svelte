<!-- @component A checkbox for a labelled option or a group with some of its rows selected. Use a label or aria-label to name it. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Checkbox, CheckboxIndicator } from '../../vendor/ui_sdk/index.js'
  import { cn } from '../../vendor/shadcn/utils.js'
  import { CheckIcon } from '../icon/index.js'
  import { checkboxClass } from './base/checkbox.styles'

  type CheckboxProps = ComponentProps<typeof Checkbox>
  let { checked = $bindable(), class: layout, ...attributes }: CheckboxProps & {
    /** The current choice. Use indeterminate when only some rows are selected. */ checked?: CheckboxProps['checked']
    /** Receives the requested choice and its cancellation details. */ onCheckedChange?: CheckboxProps['onCheckedChange']
    /** Placement and visibility in the surrounding layout. */ class?: ClassValue
    children?: never
    render?: never
  } = $props()
</script>

<Checkbox {...attributes} bind:checked class={cn(checkboxClass, layout)}>
  <CheckboxIndicator>
    {#snippet children(state)}
      {#if state.indeterminate}
        <span class="block h-0.5 w-2 rounded-full bg-current"></span>
      {:else}
        <CheckIcon/>
      {/if}
    {/snippet}
  </CheckboxIndicator>
</Checkbox>
