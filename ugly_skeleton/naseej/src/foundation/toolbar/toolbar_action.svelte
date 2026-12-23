<!-- @component A named action or toggle that participates in the parent toolbar’s roving focus. -->
<script lang="ts">
  import type {Component} from 'svelte'
  import {Toggle,ToolbarButton,Tooltip,TooltipContent,TooltipTrigger} from '../../vendor/ui_sdk/index.js'
  let {icon:Icon,label,hint,pressed,disabled=false,compact=false,mirror=false,destructive=false,invoke}:{
    /** UI glyph for this action. */ icon:Component
    /** Accessible action name. */ label:string
    /** Shortcut or reason this action is unavailable. */ hint?:string
    /** Active or partially active mark. Omit for actions. */ pressed?:boolean|'mixed'
    /** Leave a disabled option discoverable with the arrow keys. */ disabled?:boolean
    /** Reserve the larger floating hit target. */ compact?:boolean
    /** Mirror reading-order glyphs in RTL. */ mirror?:boolean
    /** Emphasize the removal action on hover. */ destructive?:boolean
    /** Activate the action in the current context. */ invoke:()=>void
  }=$props()
  const style=$derived([
    'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-page-ink outline-none hover:bg-page-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-page-accent aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-pressed:bg-page-hover aria-pressed:text-page-accent aria-[pressed=mixed]:bg-page-muted aria-[pressed=mixed]:text-page-accent aria-[pressed=mixed]:underline pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&>svg]:size-4',
    mirror&&'rtl:[&>svg]:-scale-x-100',
    compact?'w-8':'w-6.5 2xl:w-7',destructive&&'hover:text-destructive'
  ])
</script>

<Tooltip delay={350}>
  {#if pressed===undefined}
    <ToolbarButton class={style} {disabled} aria-label={label} onmousedown={e=>e.preventDefault()} onclick={invoke}>
      {#snippet render({props})}<TooltipTrigger {...props}><Icon/></TooltipTrigger>{/snippet}
    </ToolbarButton>
  {:else}
    <Toggle class={style} {pressed} {disabled} aria-label={label} onmousedown={e=>e.preventDefault()} onPressedChange={invoke}>
      {#snippet render({props})}<TooltipTrigger {...props}><Icon/></TooltipTrigger>{/snippet}
    </Toggle>
  {/if}
  <TooltipContent sideOffset={6} class="z-50 rounded-md bg-page-ink px-2 py-1 text-xs text-page shadow-sm">{hint??label}</TooltipContent>
</Tooltip>
