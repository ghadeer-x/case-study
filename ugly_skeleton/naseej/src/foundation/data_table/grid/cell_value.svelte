<!-- @component One value as a person reads it. The search text is marked where it appears. -->
<script lang="ts">
  import { CheckIcon } from '../../icon/index.js'
  import type { CellValue, Column } from '../base/dataset'
  import { matchIn } from '../base/criteria'
  import { contentClass } from '../base/data_table.styles'
  import { badgeVariants } from '../../../vendor/shadcn/components/ui/badge/index.js'

  let { column, value, text, query, wrap }: {
    /** The column, which decides the form. */ column: Column
    /** The stored value. */ value: CellValue
    /** The value formatted for the active language. */ text: string
    /** Text to mark, or nothing. */ query: string
    /** Show long text on several lines. */ wrap: boolean
  } = $props()
  const match = $derived(query ? matchIn(text, query) : undefined)
</script>

{#snippet marked()}
  {#if match}{text.slice(0, match[0])}<mark class="rounded-sm bg-amber-200 text-inherit dark:bg-amber-700/60">{text.slice(...match)}</mark>{text.slice(match[1])}{:else}{text}{/if}
{/snippet}

<span data-content class={contentClass(column.kind === 'number', wrap)}>
  {#if value === null}
    <!-- An empty cell stays blank. It never reads as zero or no. -->
  {:else if column.kind === 'boolean'}
    <span class={['inline-grid size-4 place-items-center rounded-[5px] border align-middle [&>svg]:size-3.5',
      value ? 'border-primary bg-primary text-primary-foreground' : 'border-input']} aria-hidden="true">
      {#if value}<CheckIcon/>{/if}
    </span><span class="sr-only">{text}</span>
  {:else if column.kind === 'choice'}
    <span class={[badgeVariants({ variant: 'secondary' }), 'max-w-full']}><bdi class="truncate">{@render marked()}</bdi></span>
  {:else}
    <bdi dir={column.kind === 'text' ? 'auto' : undefined}>{@render marked()}</bdi>
  {/if}
</span>
