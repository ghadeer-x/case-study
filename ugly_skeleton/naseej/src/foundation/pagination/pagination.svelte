<!-- @component Move through an authorized result. The caller owns the query, cursors and active page. -->
<script lang="ts">
  import { QuaternaryButton } from '../button/index.js'
  import { ChevronEndIcon } from '../icon/index.js'
  import { Select } from '../select/index.js'
  import * as m from '../../paraglide/messages.js'

  let { locale, offset, limit, count, total, previous, next, resize, busy = false }: {
    /** Reading language. */ locale: 'ar' | 'en'
    /** Records before this page. */ offset: number
    /** Requested page size. */ limit: number
    /** Returned items in this page. */ count: number
    /** All authorized matches. */ total: number
    /** Return to a stored continuation. */ previous: () => void
    /** Load the next window. */ next: () => void
    /** When supplied, show a size selector. */ resize?: (limit: number) => void
    /** Prevent overlapping requests. */ busy?: boolean
  } = $props()
  const options = $derived({ locale })
  const sizes = [25, 50, 100, 200].map(n => ({value:String(n), label:String(n)}))
  const range = $derived(m.pagination__range({start:count ? offset + 1 : 0,end:offset + count,total},options))
</script>

<div class="flex flex-wrap items-center justify-end gap-1 text-xs text-muted-foreground tabular-nums" data-region="pagination">
  {#if resize}
    <Select class="me-2 h-8 w-20" aria-label={m.pagination__size({},options)}
      value={String(limit)} items={sizes} disabled={busy} onValueChange={value=>resize?.(Number(value))}/>
  {/if}
  <span role="status" aria-atomic="true" class="whitespace-nowrap px-1">{range}</span>
  <QuaternaryButton size="sm" class="pointer-coarse:size-11 ltr:[&>svg]:-scale-x-100"
    icon={ChevronEndIcon} label={m.pagination__previous({},options)} state={busy || !offset ? 'disabled' : 'active'} onclick={previous}/>
  <QuaternaryButton size="sm" class="pointer-coarse:size-11 rtl:[&>svg]:-scale-x-100"
    icon={ChevronEndIcon} label={m.pagination__next({},options)} state={busy || offset + count >= total ? 'disabled' : 'active'} onclick={next}/>
</div>
