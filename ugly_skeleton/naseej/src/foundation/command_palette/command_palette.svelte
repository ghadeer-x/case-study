<!-- @component A modal search dialog. Its owner supplies ranked results, keys and translated labels. -->
<script lang="ts">
  import type {Snippet} from 'svelte'
  import {SearchIcon,CrossIcon} from '../icon/index.js'
  import {
    Dialog,DialogBackdrop,DialogClose,DialogContent,DialogDescription,DialogTitle,
    Command,CommandInput,CommandList,CommandEmpty,CommandPage,createCommandController
  } from '../../vendor/ui_sdk/index.js'
  interface Props {
    /** Whether to show this dialog. */
    open?:boolean
    /** Search text in the active locale. */
    query?:string
    /** ID of the current option. */
    value?:string|null
    /** UI SDK page stack for nested results. */
    pages?:string[]
    /** A highlighted record may offer a separate set of actions. */
    nextPage?:string
    /** Language tag for dialog text and controls. */
    lang?:string
    /** Reading direction for dialog layout. */
    dir?:'ltr'|'rtl'
    /** Breadcrumb and optional back control. */
    navigation?:Snippet<[()=>void]>
    /** Optional complementary section rendered inside the dialog beneath the option list. */
    supplement?:Snippet
    /** Visible alternative to Tab for the highlighted record. */
    actions?:Snippet<[()=>void]>
    /** Accessible dialog name. */
    label:string
    /** Description for assistive technology. */
    description:string
    /** Search prompt and input label. */
    placeholder:string
    /** Accessible list name. */
    listLabel:string
    /** Optional close button label. */
    closeLabel?:string
    /** Text for an empty result set. */
    empty:string
    /** Whether to show the option list. */
    showList?:boolean
    /** Whether to show the empty state when the list has no options. */
    showEmpty?:boolean
    /** Localized announcement for a result count. */
    announceCount?:(count:number)=>string
    /** Called on a requested change of visibility. */
    onOpenChange?:(open:boolean)=>void
    /** Return focus to a surviving invoker when a caller provides one. */
    finalFocus?:()=>HTMLElement|null|undefined
    /** Run an action only on explicit activation. */
    onAction?:(value:string)=>unknown
    /** Called when Enter is pressed in the search input while no option is highlighted. */
    onEnter?:()=>void
    /** A list of options, optionally grouped. */
    children:Snippet
    /** Optional status for the last invocation. */
    feedback?:Snippet
  }
  let {open=$bindable(false),query=$bindable(''),value=$bindable(null),label,description,
    pages=$bindable([]),nextPage,lang,dir,navigation,supplement,actions,placeholder,listLabel,closeLabel,empty,
    showList=true,showEmpty=true,announceCount,onOpenChange,finalFocus,onAction,onEnter,children,feedback}:Props=$props()
  const controller=createCommandController()
  function showActions() {
    if(nextPage && controller.push(nextPage))controller.focus()
  }
  function back() {
    if(controller.pop())controller.focus()
  }
  function navigate(event:KeyboardEvent) {
    if(event.defaultPrevented || event.isComposing)return
    if(event.key==='Tab' && nextPage && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault()
      showActions()
      return
    }
    if(event.key==='Enter' && value===null && onEnter && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault()
      onEnter()
    }
  }
</script>

<Dialog bind:open {onOpenChange} presentation="dialog">
  <DialogBackdrop class="fixed inset-0 z-50 bg-black/25 motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0" />
  <DialogContent initialFocus="[role=combobox]" {finalFocus} {lang} {dir} class="fixed inset-x-0 top-[min(10dvh,5rem)] z-50 mx-auto flex max-h-[min(84dvh,calc(100dvh-2rem))] w-[min(42rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-xl outline-none motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0">
    <DialogTitle class="sr-only">{label}</DialogTitle>
    <DialogDescription class="sr-only">{description}</DialogDescription>
    <Command bind:query bind:value bind:pages {controller} filter={false} loop {onAction} pendingAnnouncement=""
      class="flex min-h-0 flex-1 flex-col"
      announcement={result=>result.type==='results' ? announceCount?.(result.count) ?? null : null}>
      {@render navigation?.(back)}
      <div class="flex shrink-0 min-w-0 items-center gap-2 border-b border-border px-3 text-muted-foreground [&_svg]:size-[18px]">
        <SearchIcon />
        <CommandInput onkeydown={navigate} dir="auto" aria-label={placeholder} {placeholder} autocomplete="off" class="h-13 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"/>
        {#if closeLabel}
          <DialogClose aria-label={closeLabel} class="grid size-9 cursor-pointer place-items-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11"><CrossIcon /></DialogClose>
        {/if}
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {#if showList && showEmpty}
          <CommandEmpty class="empty:hidden"><p class="px-4 py-8 text-center text-sm text-muted-foreground">{empty}</p></CommandEmpty>
        {/if}
        <CommandList aria-label={listLabel} class={['px-1.5 py-1 empty:hidden', !showList && 'hidden']}>
          {#if showList}
            {#key pages.at(-1)}
              <CommandPage value={pages.at(-1)}>{@render children()}</CommandPage>
            {/key}
          {/if}
        </CommandList>
        {@render supplement?.()}
      </div>
      {#if showList && nextPage}{@render actions?.(showActions)}{/if}
      {@render feedback?.()}
    </Command>
  </DialogContent>
</Dialog>
