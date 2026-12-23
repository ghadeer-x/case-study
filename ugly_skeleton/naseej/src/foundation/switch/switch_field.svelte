<!-- @component A setting that takes effect immediately. Supply a label or aria-label. The shadcn Maia thumb follows the layout direction. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Switch, SwitchThumb } from '../../vendor/ui_sdk/index.js'
  import { cn } from '../../vendor/shadcn/utils.js'

  type SwitchProps = ComponentProps<typeof Switch>
  let { checked = $bindable(), class: layout, ...attributes }: SwitchProps & {
    /** Whether the setting is on. */ checked?: boolean
    /** Receives the requested setting and its cancellation details. */ onCheckedChange?: SwitchProps['onCheckedChange']
    /** Placement in the surrounding layout. */ class?: ClassValue
    children?: never
    render?: never
  } = $props()
</script>

<Switch {...attributes} bind:checked
  class={cn('relative inline-flex h-[18.4px] w-8 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input outline-none motion-safe:transition-colors after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-checked:bg-primary', layout)}>
  <SwitchThumb class="pointer-events-none block size-4 rounded-full bg-background motion-safe:transition-transform data-checked:translate-x-[calc(100%-2px)] rtl:data-checked:-translate-x-[calc(100%-2px)]"/>
</Switch>
