<!-- @component Choose an opaque color by swatch, hue and shade, or exact hex code. -->
<script lang="ts">
  import { ContentButton } from '../button/index.js'
  import { Popover, PopoverContent, PopoverTrigger } from '../popover/index.js'
  import { Input } from '../text_field/index.js'
  import {
    ColorPicker, ColorPickerArea, ColorPickerAreaThumb, ColorPickerInput, ColorPickerSlider, ColorPickerSliderThumb,
    ColorPickerSwatch, ColorPickerSwatches, ColorPickerSwatchItem, convertColor, parseColor,
  } from '../../vendor/ui_sdk/index.js'
  import * as m from '../../paraglide/messages.js'
  import { getLocale, getTextDirection } from '../../paraglide/runtime.js'

  let { value = $bindable(), label, id, presets = [], disabled, readOnly, onValueChange, class: layout }: {
    /** Current color, updated as a six-digit hex code. */ value: string
    /** Accessible name for the trigger and editor. */ label: string
    /** Connect an external label to the trigger. */ id?: string
    /** Optional colors shown below the trigger. */ presets?: readonly string[]
    /** Prevent focus and changes. */ disabled?: boolean
    /** Allow inspection without changes. */ readOnly?: boolean
    /** Let the caller decide whether to update the draft. */ onValueChange?: (value: string) => void
    /** Layout of the group in its parent. */ class?: string
  } = $props()

  const locale = $derived(getLocale())
  const percent = $derived(new Intl.NumberFormat(locale, { style: 'percent' }))
  const channels = $derived.by(() => {
    const color = parseColor(value)
    if (!color) return
    const [, saturation, brightness] = convertColor(color, 'hsv').coords
    if (saturation == null || brightness == null) return
    return m.naseej__color_field__channels({
      saturation: percent.format(saturation / 100),
      brightness: percent.format(brightness / 100),
    })
  })
  function choose(next: string) {
    if (onValueChange) onValueChange(next)
    else value = next
  }
</script>

<ColorPicker aria-label={label} {disabled} {readOnly} class={layout} format="hex" bind:value={() => value, choose}
  onValueChange={(next, details) => { if (!/^#[0-9a-f]{6}$/i.test(next)) details.cancel() }}>
  <Popover presentation="popover">
    <PopoverTrigger {id} {disabled} aria-label={label} data-color-trigger data-value={value}>
      {#snippet render({ props })}
        <ContentButton {...props} class="h-9 w-full min-w-9 rounded-4xl border border-input bg-input/30 p-1 pointer-coarse:min-h-11">
          <ColorPickerSwatch aria-label={value} class="size-full rounded-full bg-(--color-picker-color) ring-1 ring-foreground/10 ring-inset"/>
        </ContentButton>
      {/snippet}
    </PopoverTrigger>
    <PopoverContent dir={getTextDirection(locale)} aria-label={label} initialFocus="input" align="start" sideOffset={6} collisionPadding={8}
      class="z-50 grid max-h-(--available-height) w-64 max-w-(--available-width) gap-4 overflow-auto overscroll-contain rounded-2xl bg-popover p-4 text-popover-foreground shadow-2xl ring-1 ring-foreground/5 outline-none">
      <ColorPickerArea class="relative h-36 cursor-crosshair touch-none rounded-xl [background:var(--color-area-background)] ring-1 ring-foreground/10 ring-inset">
        <ColorPickerAreaThumb aria-label={m.naseej__color_field__area()} aria-valuetext={channels}
          class="size-4 -translate-1/2 rounded-full border-2 border-white bg-(--color-picker-color) shadow-md ring-1 ring-black/30 outline-none focus-visible:ring-4 focus-visible:ring-ring"/>
      </ColorPickerArea>
      <ColorPickerSlider channel="hue" class="relative h-4 cursor-pointer touch-none rounded-full [background:var(--color-slider-spectrum)] pointer-coarse:h-8">
        <ColorPickerSliderThumb aria-label={m.naseej__color_field__hue()}
          class="size-5 -translate-1/2 rounded-full border-[3px] border-white shadow-md ring-1 ring-black/30 outline-none focus-visible:ring-4 focus-visible:ring-ring"/>
      </ColorPickerSlider>
      <ColorPickerInput aria-label={m.naseej__color_field__hex()}>
        {#snippet render({ props })}
          <Input {...props} type="text" dir="ltr" class="font-mono pointer-coarse:min-h-11"/>
        {/snippet}
      </ColorPickerInput>
    </PopoverContent>
  </Popover>
  {#if presets.length}
    <ColorPickerSwatches aria-label={m.naseej__color_field__presets()} class="mt-3 flex flex-wrap gap-2.5 p-1">
      {#each presets as preset (preset)}
        <ColorPickerSwatchItem value={preset} aria-label={preset}
          class="size-8 cursor-pointer rounded-full border border-border bg-(--color-picker-color) ring-offset-background outline-none hover:ring-2 hover:ring-ring/50 hover:ring-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-selected:ring-2 data-selected:ring-primary data-selected:ring-offset-2 aria-disabled:cursor-default pointer-coarse:size-11"/>
      {/each}
    </ColorPickerSwatches>
  {/if}
</ColorPicker>
