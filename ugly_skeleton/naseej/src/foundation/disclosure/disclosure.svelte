<!-- @component Show or hide a section while preserving its current fields and nested controls. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ContentButton } from '../button/index.js'
  import { ChevronEndIcon } from '../icon/index.js'
  import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '../../vendor/ui_sdk/index.js'

  let { label, open = $bindable(false), children }: {
    /** The translated name on the trigger. */ label: string
    /** Show the section. Bind it to follow the state of the trigger. */ open?: boolean
    /** The content to preserve while the section is closed. */ children: Snippet
  } = $props()
</script>

<Collapsible bind:open>
  <CollapsibleTrigger>
    {#snippet render({ props })}
      <ContentButton {...props} class="group/disclosure min-h-8 w-full gap-1 rounded-md text-start pointer-coarse:min-h-11">
        <span aria-hidden="true" class="shrink-0 motion-safe:transition-transform group-aria-expanded/disclosure:rotate-90 rtl:rotate-180">
          <ChevronEndIcon/>
        </span>
        <span class="min-w-0 wrap-anywhere">{label}</span>
      </ContentButton>
    {/snippet}
  </CollapsibleTrigger>
  <CollapsiblePanel keepMounted>{@render children()}</CollapsiblePanel>
</Collapsible>
