<!-- @component Type an ISO date or pick a day. Local times keep their hour, minute and optional seconds in the caller's time zone. -->
<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'
  import { getLocale, type Locale } from '../../paraglide/runtime.js'
  import * as m from '../../paraglide/messages.js'
  import { isISODate } from '../../vendor/ui_sdk/index.js'
  import { cn } from '../../vendor/cn/index.js'
  import { Input } from '../text_field/index.js'
  import { Select } from '../select/index.js'
  import CalendarButton from './calendar_button.svelte'

  const uid = $props.id()
  let { id = uid, label, value = $bindable(''), withTime = false, disabled, locale = getLocale(),
    class: layout, 'aria-invalid': invalid, ...attributes }:
    Pick<HTMLInputAttributes, 'id' | 'class' | 'name' | 'required' | 'aria-label' | 'aria-invalid' | 'aria-describedby' | 'onkeydown'> & {
      /** YYYY-MM-DD, optionally followed by a local time. Invalid drafts expose an empty value. */ value?: string
      /** Visible label when the parent supplies no external label. */ label?: string
      /** Include local time, with no time zone conversion. */ withTime?: boolean
      /** Disable the field and calendar together. */ disabled?: boolean
      /** Language of calendar navigation and time options. */ locale?: Locale
    } = $props()

  const language = $derived({ locale })
  const labels = $derived({
    open: m.naseej__calendar__open({}, language),
    previous: m.naseej__calendar__previous({}, language),
    next: m.naseej__calendar__next({}, language),
  })
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/
  let input = $state<HTMLInputElement | null>(null)
  let draft = $derived(value)
  const day = $derived(draft.slice(0, 10))
  const time = $derived(draft.slice(11))
  let localTime = $derived(clock.test(time) ? time : '00:00')
  const problem = $derived(draft && !valid(draft) ? (withTime
    ? m.naseej__calendar__invalidTime({}, language) : m.naseej__calendar__invalid({}, language)) : '')
  $effect(() => { input?.setCustomValidity(problem) })

  function valid(text: string) {
    return withTime ? isISODate(text.slice(0, 10)) && text[10] === 'T' && clock.test(text.slice(11)) : isISODate(text)
  }
  function edit(text: string) {
    const normalized = text.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/^(.{10})[ t]/, '$1T')
    value = valid(normalized) ? normalized : ''
    draft = normalized
  }
  function times(count: number) {
    const format = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 })
    return Array.from({ length: count }, (_, n) => ({ value: String(n).padStart(2, '0'), label: format.format(n) }))
  }
  function setTime(next: string) {
    localTime = next
    if (isISODate(day)) edit(day + 'T' + next)
  }
</script>

<div class={cn('grid min-w-0 gap-1', layout)}>
  {#if label}<label for={id}>{label}</label>{/if}
  <div class="flex min-w-0 items-center rounded-xl border border-input bg-input/30 pe-0.5 text-foreground focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
    <Input {...attributes} {id} {disabled} bind:ref={input} type="text" data-slot="date-input" autocomplete="off" dir="ltr"
      class="min-w-0 flex-1 rounded-xl border-0 bg-transparent pe-1 ps-2 text-sm tabular-nums focus-visible:ring-0 pointer-coarse:min-h-11"
      aria-invalid={problem ? true : invalid} bind:value={() => draft, edit} placeholder={withTime ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD'}/>
    <CalendarButton {locale} {labels} {disabled} day={isISODate(day) ? day : null}
      choose={next => edit(withTime ? next + 'T' + localTime : next)}>
      {#if withTime}
        <div class="mt-2 flex gap-2 border-t border-border pt-2">
          <div class="grid flex-1 gap-1">
            <Select label={m.naseej__calendar__hour({}, language)} class="w-full" items={times(24)}
              value={localTime.slice(0, 2)} onValueChange={hour => setTime(hour + localTime.slice(2))}/>
          </div>
          <div class="grid flex-1 gap-1">
            <Select label={m.naseej__calendar__minute({}, language)} class="w-full" items={times(60)}
              value={localTime.slice(3, 5)} onValueChange={minute => setTime(localTime.slice(0, 3) + minute + localTime.slice(5))}/>
          </div>
        </div>
      {/if}
    </CalendarButton>
  </div>
</div>
