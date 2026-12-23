<!-- @component A selectable month with entry previews. The caller supplies calendar days in the display time zone. -->
<script lang="ts">
  import { Calendar, CalendarPrevious, CalendarNext, CalendarHeading, CalendarGrid, CalendarWeekdays,
    CalendarWeekday, CalendarWeeks, CalendarDay } from '../../../vendor/ui_sdk/index'
  import { ChevronEndIcon } from '../../icon/index'
  import { QuaternaryButton } from '../../button/index'

  let { locale, dir, day, today, entries, labels, select }: {
    /** Language for the month, weekdays and day numbers. */ locale: string
    /** Reading order of the calendar. */ dir: 'ltr' | 'rtl'
    /** Selected day as YYYY-MM-DD. */ day: string
    /** Current day as YYYY-MM-DD in the display time zone. */ today: string
    /** Inclusive calendar date spans with accessible names. */ entries: readonly { start: string; end: string; title: string }[]
    /** Translated navigation labels. */ labels: { previous: string; next: string; today: string }
    /** Called on day selection or an explicit change of month. */ select: (day: string) => void
  } = $props()

  const step = 'grid size-9 cursor-pointer place-items-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 pointer-coarse:size-11 [&>svg]:size-4'
  const numbers = $derived(new Intl.NumberFormat(locale))
  const dates = $derived(new Intl.DateTimeFormat(locale, { calendar: 'gregory', dateStyle: 'full', timeZone: 'UTC' }))
  function dayName(date: string, items: typeof entries) {
    if (!items.length) return
    const titles = items.slice(0, 2).map(entry => entry.title)
    if (items.length > 2) titles.push('+' + numbers.format(items.length - 2))
    return [numbers.format(Number(date.slice(-2))), ...titles, dates.format(Date.parse(date))].join(' ')
  }
  let month = $state('')
  $effect(() => { month = day.slice(0, 7) })
  function navigate(next: string) {
    const [year, index] = next.split('-').map(Number)
    const last = new Date(Date.UTC(year, index, 0)).getUTCDate()
    select(next + '-' + String(Math.min(last, Number(day.slice(-2)))).padStart(2, '0'))
  }
</script>

{#key locale}
  <Calendar {locale} {dir} lang={locale} value={day} {today} month={month || day.slice(0, 7)}
    weekdayFormat="short" weekStartsOn={0} deselectable={false}
    onValueChange={value => { if (typeof value === 'string') select(value) }}
    onMonthChange={(next, details) => {
      month = next
      if (details.reason === 'next-press' || details.reason === 'previous-press') navigate(next)
    }}
    class="@container min-w-0">
    <div class="mb-3 flex flex-wrap items-center gap-1">
      <CalendarHeading class="me-auto font-semibold tabular-nums"/>
      <QuaternaryButton label={labels.today} size="sm" class="pointer-coarse:min-h-11" onclick={() => {
        month = today.slice(0, 7)
        select(today)
      }}/>
      <CalendarPrevious aria-label={labels.previous} class={[step, 'ltr:-scale-x-100']}><ChevronEndIcon/></CalendarPrevious>
      <CalendarNext aria-label={labels.next} class={[step, 'rtl:-scale-x-100']}><ChevronEndIcon/></CalendarNext>
    </div>
    <CalendarGrid class="w-full table-fixed border-collapse text-sm">
      <CalendarWeekdays>
        {#snippet children(index)}
          <CalendarWeekday {index} class="truncate pb-2 text-center text-xs font-normal text-muted-foreground @min-[30rem]:text-sm"/>
        {/snippet}
      </CalendarWeekdays>
      <CalendarWeeks>
        {#snippet children(cell)}
          {const items = $derived(entries.filter(entry => entry.start <= cell.date && entry.end >= cell.date))}
          <CalendarDay value={cell.date} data-day={cell.date}
            aria-label={dayName(cell.date, items)}
            class="group h-12 cursor-pointer border border-border p-0.5 text-center align-top hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-selected:bg-primary/10 data-outside-month:text-muted-foreground @min-[30rem]:h-22 @min-[30rem]:p-1">
            {#snippet children(state)}
              <span class="mx-auto grid size-7 place-items-center rounded-full tabular-nums group-data-today:font-semibold group-data-today:ring-1 group-data-today:ring-primary group-data-selected:bg-primary group-data-selected:text-primary-foreground">
                {state.label}
              </span>
              {#if items.length}
                <span aria-hidden="true" class="mx-auto mt-1 block size-1.5 rounded-full bg-primary @min-[30rem]:hidden"></span>
                <span aria-hidden="true" class="mt-1 hidden gap-0.5 text-start text-xs @min-[30rem]:grid">
                  {#each items.slice(0, 2) as item, index}
                    <span class="flex min-w-0 gap-1 rounded-sm bg-primary/10 px-1 py-0.5 text-foreground">
                      <bdi class="min-w-0 flex-1 truncate">{item.title}</bdi>
                      {#if index === 1 && items.length > 2}<bdi dir="ltr">+{numbers.format(items.length - 2)}</bdi>{/if}
                    </span>
                  {/each}
                </span>
              {/if}
            {/snippet}
          </CalendarDay>
        {/snippet}
      </CalendarWeeks>
    </CalendarGrid>
  </Calendar>
{/key}
