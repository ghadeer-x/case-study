<!-- @component Every action of one column. Dragging and resizing have an entry here for the keyboard and touch. -->
<script lang="ts">
  import { onMount, tick, untrack, type Component } from 'svelte'
  import { menuItemClass, popoverClass, separatorClass } from '../base/data_table.styles'
  import { summariesFor, type Summary } from '../base/summaries'
  import type { DataTableController } from '../data_table.controller.svelte'
  import { cn } from '../../../vendor/shadcn/utils.js'
  import { totalText } from '../footer/total_text'
  import KindIcon from '../grid/kind_icon.svelte'
  import {
    ArrowDownIcon, ArrowUpIcon, CheckIcon, ChevronEndIcon, CopyIcon, DeleteIcon, HashtagIcon, ListFilterIcon, MoveHorizontalIcon, MoveIcon, PinIcon, PlusIcon,
    RefreshIcon, PencilIcon, ViewOffIcon,
  } from '../../icon/index.js'
  import {
    createMenuController, Menu, MenuContent, MenuItem, MenuItemIndicator, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuSub, MenuSubContent, MenuSubTrigger,
  } from '../../../vendor/ui_sdk/index'

  let { table, columnId, id }: {
    /** The table that owns the column. */ table: DataTableController
    /** The column. Mount a new menu for another one. */ columnId: string
    /** Prefix of the header button IDs. */ id: string
  } = $props()
  const { t, model } = $derived(table)
  // Actions and the focus return run after the menu closes, so they keep the ID itself.
  const own = untrack(() => columnId), header = untrack(() => `${id}-head-${columnId}`)
  const column = $derived(table.column(own))
  const pin = $derived(model.pinOf(own))
  const sort = $derived(model.sortOf(own))
  const menu = createMenuController()
  const submenu = [popoverClass, 'min-w-48 max-h-(--available-height)']

  /** Sort by this column alone. The header adds further sort keys with Shift. */
  function sortBy(descending: boolean) {
    model.sortBy([{ columnId: own, descending }])
  }
  // Relationship IDs contain "+" and "/". Pass the real header to the SDK for pointer and keyboard opens.
  const anchor = () => document.getElementById(header)?.closest('th')
  onMount(() => {
    const element = anchor()
    if (!element) { table.menuColumn = undefined; return }
    void menu.open({ anchor: element }).then(tick).then(() => { if (table.menuColumn === own) table.menuColumn = undefined })
  })
  async function after(action: () => void) {
    await tick()
    action()
  }
</script>

{#snippet item(Icon: Component, label: string, act: () => void, disabled = false, destructive = false)}
  <MenuItem class={menuItemClass} {disabled} {destructive} onSelect={act}><Icon/>{label}</MenuItem>
{/snippet}

{#if column}
  <Menu controller={menu} presentation="popover">
    <MenuContent align="start" side="bottom" sideOffset={2} collisionPadding={8}
      class={cn(popoverClass, 'w-64 max-h-(--available-height)')} aria-label={t('columnOptions', { column: column.label })}
      finalFocus={anchor}>
      <div class="flex min-w-0 items-center gap-2.5 px-2 py-1 text-[0.9375rem] font-medium rtl:text-base">
        <span class="grid size-7 shrink-0 place-items-center rounded-md border border-border text-muted-foreground [&_svg]:size-4"><KindIcon kind={column.kind}/></span>
        <bdi class="min-w-0 wrap-anywhere">{column.label}</bdi>
      </div>
      <MenuSeparator class={separatorClass}/>
      {@render item(ArrowUpIcon, t('sortAscending'), () => sortBy(false))}
      {@render item(ArrowDownIcon, t('sortDescending'), () => sortBy(true))}
      {#if sort}{@render item(RefreshIcon, t('removeSort'), () => model.sortBy(model.sorts.filter(other => other.columnId !== own)))}{/if}
      {@render item(ListFilterIcon, t('filterColumn'), () => after(() => table.show('filter', own)))}
      <MenuSub>
        <MenuSubTrigger class={menuItemClass}><HashtagIcon/><span class="min-w-0 flex-1 wrap-anywhere">{t('totalFor', { column: column.label })}</span><span class="rtl:-scale-x-100"><ChevronEndIcon/></span></MenuSubTrigger>
        <MenuSubContent class={submenu}>
          <MenuRadioGroup value={model.summaryOf(column)} onValueChange={value => model.summarizeWith(own, value as Summary)}>
            {#each summariesFor(column.kind) as summary (summary)}
              <MenuRadioItem value={summary} class={[menuItemClass, 'justify-between']}>{totalText(table, { column, summary })}<MenuItemIndicator><CheckIcon/></MenuItemIndicator></MenuRadioItem>
            {/each}
          </MenuRadioGroup>
        </MenuSubContent>
      </MenuSub>
      <MenuSeparator class={separatorClass}/>
      {#if table.ownsColumn(own)}{@render item(PencilIcon, t('editColumn'), () => { table.dialog = { type: 'column', columnId: own } }, table.locked)}{/if}
      {#if (!table.readOnly || table.ownColumns) && !table.isSystem(own)}
      {@render item(PlusIcon, t('insertBefore'), () => { table.dialog = { type: 'column', beside: own, side: 'before' } }, table.locked)}
      {@render item(PlusIcon, t('insertAfter'), () => { table.dialog = { type: 'column', beside: own, side: 'after' } }, table.locked)}
      {@render item(CopyIcon, t('duplicateColumn'), () => table.duplicateColumn(own), table.locked || table.reserved(column.label))}
      <MenuSeparator class={separatorClass}/>
      {/if}
      <MenuSub>
        <MenuSubTrigger class={menuItemClass} disabled={table.locked}><MoveIcon/><span class="flex-1">{t('display')}</span><span class="rtl:-scale-x-100"><ChevronEndIcon/></span></MenuSubTrigger>
        <MenuSubContent class={submenu}>
          {#if pin !== 'start'}{@render item(PinIcon, t('pinStart'), () => model.pin(own, 'start'))}{/if}
          {#if pin !== 'end'}{@render item(PinIcon, t('pinEnd'), () => model.pin(own, 'end'))}{/if}
          {#if pin}{@render item(PinIcon, t('unpin'), () => model.pin(own))}{/if}
          {@render item(MoveIcon, t('moveBefore'), () => model.move(own, -1), !model.neighbor(own, -1))}
          {@render item(MoveIcon, t('moveAfter'), () => model.move(own, 1), !model.neighbor(own, 1))}
          {@render item(MoveHorizontalIcon, t('resizeColumn'), () => after(() => setTimeout(() => table.resizeByKeyboard(own))))}
          {@render item(MoveHorizontalIcon, t('fitColumn'), () => table.fitColumn(own))}
          {@render item(RefreshIcon, t('resetWidth'), () => model.resize(own))}
        </MenuSubContent>
      </MenuSub>
      {@render item(ViewOffIcon, t('hideColumn'), () => model.setHidden(own, true), table.locked || !model.canHide(own))}
      {#if table.ownsColumn(own)}
      <MenuSeparator class={separatorClass}/>
      {@render item(DeleteIcon, t('deleteColumn'), () => table.requestColumnRemoval(own), table.locked || table.data?.columns.length === 1, true)}
      {/if}
    </MenuContent>
  </Menu>
{/if}
