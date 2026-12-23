<!-- @component A low-emphasis action whose name and secondary information come from its content. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { buttonStyle } from '../base/button.styles.js'

  let { ref = $bindable(null), type = 'button', class: className, children, ...props }: Omit<HTMLButtonAttributes, 'children'> & {
    /** The focus target for a drawer trigger or a draggable row. */ ref?: HTMLButtonElement | null
    /** A visible name and supporting content, without nested controls. */ children: Snippet
  } = $props()
</script>

<button data-slot="button" {...props} bind:this={ref} {type}
  class={buttonStyle('ghost', false, { className: ['h-auto min-w-0 cursor-pointer justify-start p-0 text-start whitespace-normal', className] })}>
  {@render children()}
</button>
