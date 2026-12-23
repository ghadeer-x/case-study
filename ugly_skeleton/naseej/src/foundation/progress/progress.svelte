<!-- @component Announce the progress of a named task. Omit the value while the amount of work is unknown. -->
<script lang="ts">
  import { Progress as Root, ProgressIndicator, ProgressTrack } from '../../vendor/ui_sdk/index.js'
  import { track, indicator } from './base/progress.styles'

  let { 'aria-label': label, value, max = 100, class: layout }: {
    /** The localized name of the task. */ 'aria-label': string
    /** Completed units. */ value?: number
    /** Total units. Defaults to 100. */ max?: number
    /** Space allocated by the surrounding layout. */ class?: string
  } = $props()
</script>

<Root aria-label={label} {value} {max} class={['w-full min-w-0', layout]}>
  <ProgressTrack class={track}>
    <ProgressIndicator class={indicator}/>
  </ProgressTrack>
</Root>
