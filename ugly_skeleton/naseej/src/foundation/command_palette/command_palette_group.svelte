<!-- @component A named section of the visible search results. -->
<script lang="ts">
  import type {Snippet} from 'svelte'
  import {CommandGroup,CommandGroupLabel} from '../../vendor/ui_sdk/index.js'
  interface Props {
    /** Accessible name for this group. */
    heading:string
    /** Options in search order. */
    children:Snippet
  }
  let {heading,children}:Props=$props()
</script>
<CommandGroup class="grid gap-0.5 border-border py-1 [&+&]:border-t">
  <CommandGroupLabel class="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">{heading}</CommandGroupLabel>
  {@render children()}
</CommandGroup>
