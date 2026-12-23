<script module lang="ts">
  /** A stable form value and its translated or user-supplied label. */
  export interface SelectOption {
    value: string
    label: string
    disabled?: boolean
  }
</script>

<!-- @component Choose one option with a keyboard, pointer or touch. Bind a draft or ask the caller to confirm a change. -->
<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { Select as Root, SelectContent, SelectItem, SelectItemIndicator, SelectLabel, SelectTrigger, SelectValue } from '../../vendor/ui_sdk/index.js'
  import { ArrowDownIcon, CheckIcon } from '../icon/index.js'
  import { selectStyles } from './base/select.styles'

  let { items, value = $bindable(''), onValueChange, label, name, required, disabled, form, dir, class: layout, ...attributes }:
    Pick<HTMLButtonAttributes, 'id' | 'dir' | 'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid' | 'onkeydown' | `data-${string}`> & {
      /** Layout of the trigger in its parent. */ class?: string
      /** Visible field label. Omit it for an external label or an aria-label. */ label?: string
      /** Choices in display order. Values must be unique. */ items: readonly SelectOption[]
      /** Bind this value for a local draft. */ value?: string
      /** When supplied, the caller confirms the change by updating value. */ onValueChange?: (value: string) => void
      /** Submit the choice under this field name. */ name?: string
      /** ID of the form, if the picker is outside it. */ form?: string
      /** Require a nonempty value before submission. */ required?: boolean
      /** Prevent selection and exclude this field from submission. */ disabled?: boolean
    } = $props()

  const styles = selectStyles()
  const options = $derived(items.slice())
  function choose(next: string | null) {
    if (onValueChange) onValueChange(next ?? '')
    else value = next ?? ''
  }
</script>

<Root {name} {form} {disabled} {required} items={options} bind:value={() => value, choose} presentation="popover">
  {#if label}<SelectLabel>{label}</SelectLabel>{/if}
  <SelectTrigger {...attributes} {dir} data-name={name} data-value={value} class={styles.trigger({ class: layout })}>
    <SelectValue dir="auto" class={styles.value()}/>
    <ArrowDownIcon/>
  </SelectTrigger>
  <SelectContent {dir} align="start" sideOffset={4} collisionPadding={8} alignItemWithTrigger={false} class={styles.content()}>
    {#each options as option (option.value)}
      <SelectItem {...option} data-value={option.value} class={styles.item()}>
        <bdi>{option.label}</bdi>
        <SelectItemIndicator class={styles.indicator()}><CheckIcon/></SelectItemIndicator>
      </SelectItem>
    {/each}
  </SelectContent>
</Root>
