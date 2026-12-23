<!-- @component A named option with an optional icon, unavailable reason and display-only key hint. -->
<script lang="ts">
  import type {Component,Snippet} from 'svelte'
  import {CommandItem,CommandShortcut} from '../../vendor/ui_sdk/index.js'
  interface Props {
    /** Unique action ID. */
    value:string
    /** Accessible name without shortcut hints. */
    label?:string
    /** Optional leading glyph. */
    icon?:Component
    /** Mirror a directional icon in RTL. */
    mirror?:boolean
    /** Reason this option cannot be activated. */
    disabledReason?:string
    /** Display only. The owner handles actual shortcuts. */
    shortcut?:string
    /** Optional activation callback for an individually handled item. */
    onSelect?:()=>unknown
    /** Visible label. */
    children:Snippet
    /** End part for custom key hints. */
    end?:Snippet
  }
  let {value,label,icon:Icon,mirror=false,disabledReason,shortcut,onSelect,children,end}:Props=$props()
</script>

<CommandItem {value} {label} {onSelect} disabled={!!disabledReason} title={disabledReason}
  aria-description={disabledReason}
  class="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-foreground outline-none data-disabled:cursor-not-allowed data-disabled:text-muted-foreground data-highlighted:bg-violet-100 data-highlighted:text-violet-950 data-pending:cursor-progress pointer-coarse:min-h-11 dark:data-highlighted:bg-violet-400/20 dark:data-highlighted:text-violet-100">
  {#if Icon}<span aria-hidden="true" class={['shrink-0 [&_svg]:size-4',mirror&&'rtl:-scale-x-100']}><Icon/></span>{/if}
  <bdi class="min-w-0 flex-1 wrap-anywhere">{@render children()}</bdi>
  {#if end}{@render end()}{:else if shortcut}
    <CommandShortcut {shortcut} dir="ltr" class="shrink-0 text-xs text-muted-foreground" />
  {/if}
</CommandItem>
