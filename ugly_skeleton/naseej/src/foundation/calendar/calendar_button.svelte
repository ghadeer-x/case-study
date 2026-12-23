<!-- @component A calendar beside a typed date. A chosen day keeps its calendar date in every time zone. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { calendarDayClass, popoverClass } from './base/calendar.styles'
  import { CalendarIcon, ChevronEndIcon } from '../icon/index.js'
  import {
    Calendar, CalendarDay, CalendarGrid, CalendarHeading, CalendarNext, CalendarPrevious, CalendarWeekday, CalendarWeekdays,
    CalendarWeeks, Popover, PopoverContent, PopoverTrigger,
  } from '../../vendor/ui_sdk/index'

  let { locale, labels, day, choose, disabled, children }: {
    /** Language for the month and weekdays. */ locale: string
    /** Localized labels for the trigger and navigation. */ labels: { open: string; previous: string; next: string }
    /** Initial civil day. */ day: string | null
    /** Disable the button and the picker. */ disabled?: boolean
    /** Optional time controls. */ children?: Snippet
    /** Called with a day as YYYY-MM-DD. */ choose: (day: string) => void
  } = $props()
  let open = $state(false)
  const step = 'grid size-8 cursor-pointer place-items-center rounded-full hover:bg-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring [&>svg]:size-4'
</script>

<Popover bind:open modal={false} presentation="popover">
  <PopoverTrigger aria-label={labels.open} {disabled}
    class="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-11 [&>svg]:size-4"><CalendarIcon/></PopoverTrigger>
  {#if open && !disabled}
    <PopoverContent data-calendar-popup align="end" sideOffset={4} collisionPadding={6} class={popoverClass} aria-label={labels.open} initialFocus={day ? '[data-selected]' : '[data-today]'}>
      <Calendar value={day} {locale} weekdayFormat="narrow" deselectable onValueChange={(next, details) => {
        // A second press confirms the current day and closes the popup. Only text edits can clear it.
        if (typeof next === 'string') choose(next)
        else details.cancel()
        open = false
      }}>
        <div class="flex items-center justify-between gap-2 pb-2">
          <CalendarPrevious class={[step, 'ltr:-scale-x-100']} aria-label={labels.previous}><ChevronEndIcon/></CalendarPrevious>
          <CalendarHeading class="text-sm font-medium"/>
          <CalendarNext class={[step, 'rtl:-scale-x-100']} aria-label={labels.next}><ChevronEndIcon/></CalendarNext>
        </div>
        <CalendarGrid>
          <CalendarWeekdays>
            {#snippet children(index)}<CalendarWeekday {index} class="text-xs font-normal text-muted-foreground"/>{/snippet}
          </CalendarWeekdays>
          <CalendarWeeks>
            {#snippet children(cell)}<CalendarDay value={cell.date} class={calendarDayClass}/>{/snippet}
          </CalendarWeeks>
        </CalendarGrid>
      </Calendar>
      {@render children?.()}
    </PopoverContent>
  {/if}
</Popover>
