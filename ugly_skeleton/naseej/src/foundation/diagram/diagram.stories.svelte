<!-- @component Connections, keyboard navigation and viewport restoration in both reading directions. -->
<script module lang="ts">
  import { defineMeta } from '@storybook/svelte-vite'
  import { expect, fn, waitFor } from 'storybook/test'
  import type { ComponentProps } from 'svelte'
  import { Diagram, type DiagramLink } from './index.js'
  import * as m from '../../paraglide/messages.js'
  import { getTextDirection } from '../../paraglide/runtime.js'

  // Sample data. Names in different scripts must retain their own text direction.
  const cards = [{ id: 'tasks', title: 'Tasks 24' }, { id: 'people', title: 'فريق الرياض • Team 3' }]
  const links: DiagramLink[] = [
    { id: 'owner', from: 'tasks', to: 'people', label: 'Owner', description: 'One owner.', start: 'many', end: 'one' },
    { id: 'reviewer', from: 'tasks', to: 'people', label: 'Reviewer', description: 'Optional reviewer.', end: 'zero_or_one' },
    { id: 'parent', from: 'tasks', to: 'tasks', label: 'المهمة الأصلية', description: 'Optional parent task.', start: 'zero_or_many', end: 'zero_or_one' },
  ]
  // A hub with four neighbors in one group, and a pair in another.
  const groups = [{ id: 'page', label: m.story__storage_explorer__page() }, { id: 'suites', label: m.story__storage_explorer__suites() }]
  const network = [
    { id: 'pages', title: 'pages', group: 'page' }, { id: 'blocks', title: 'blocks', group: 'page' }, { id: 'changes', title: 'changes', group: 'page' },
    { id: 'revisions', title: 'revisions', group: 'page' }, { id: 'outbox', title: 'outbox', group: 'page' },
    { id: 'roles', title: 'roles', group: 'suites' }, { id: 'permissions', title: 'صلاحيات permissions', group: 'suites' },
  ]
  const ties: DiagramLink[] = [
    ...['blocks', 'changes', 'revisions', 'outbox'].map(from => ({ id: `${from}>pages`, from, to: 'pages' })),
    { id: 'permissions>roles', from: 'permissions', to: 'roles' },
  ]
  /** Where a dot is drawn now, from the style each frame writes. */
  const placeOf = (dot: HTMLElement) => dot.parentElement!.style.translate.split(' ').map(parseFloat)
  const { Story } = defineMeta({
    title: 'Naseej/Foundation/Diagram', component: Diagram, tags: ['autodocs', '!dev'],
    parameters: { layout: 'fullscreen' },
    args: { cards, links, emphasis: 'tasks', open: fn() }, render: template,
  })
</script>

{#snippet template(args: ComponentProps<typeof Diagram>)}
  <div class="h-80">
    <Diagram {...args} label={m.story__storage_explorer__diagramAll()} rtl={getTextDirection() === 'rtl'}
      texts={{
        zoomIn: m.story__storage_explorer__zoomIn(), zoomOut: m.story__storage_explorer__zoomOut(),
        fit: m.story__storage_explorer__fit(), reset: m.story__storage_explorer__reset(),
        zoom: percent => m.story__storage_explorer__zoom({ percent }),
        moved: table => m.story__storage_explorer__moved({ table }),
        modes: { label: m.story__storage_explorer__drawing(), cards: m.story__storage_explorer__cards(), graph: m.story__storage_explorer__graph() },
        groups: m.story__storage_explorer__owners(),
      }}
      empty={args.cards.length ? undefined : m.story__storage_explorer__noneShown()}/>
  </div>
{/snippet}

<!-- Multiple links between cards and one loop. Each description remains available from the source card. -->
<Story name="Named connections" play={async ({ args, canvas, userEvent }) => {
  const source = canvas.getByRole('button', { name: cards[0].title })
  for (const link of links) await expect(canvas.getByText(link.label!)).toBeVisible()
  await expect(source).toHaveAccessibleDescription(links.map(link => link.description).join(' '))
  source.focus()
  await userEvent.keyboard(getTextDirection() === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}')
  await expect(canvas.getByRole('button', { name: cards[1].title })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await expect(args.open).toHaveBeenCalledWith(cards[1].id)
}}/>

<!-- Cards with fixed positions open on one click or Space, without a drag or a second click. -->
<Story name="Fixed cards" args={{ fixedCards: true }} play={async ({ args, canvas, userEvent }) => {
  const source = canvas.getByRole('button', { name: cards[0].title })
  await userEvent.click(source)
  await expect(args.open).toHaveBeenCalledWith(cards[0].id)
  source.focus()
  await userEvent.keyboard(getTextDirection() === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}')
  await userEvent.keyboard(' ')
  await expect(args.open).toHaveBeenLastCalledWith(cards[1].id)
}}/>

<!-- An empty filter has a status message and no focusable cards. -->
<Story name="Empty drawing" args={{ cards: [], links: [] }} play={async ({ canvas }) => {
  await expect(canvas.getByRole('status')).toHaveTextContent(m.story__storage_explorer__noneShown())
  await expect(canvas.queryByRole('button', { name: cards[0].title })).toBeNull()
}}/>

<!-- A host restores the previous view to continue after Back. -->
<Story name="Zoom resumes where the reader left it" args={{ restore: { x: 32, y: 48, zoom: 0.8 }, onViewport: fn() }}
  play={async ({ args, canvas, userEvent }) => {
    await waitFor(() => expect(args.onViewport).toHaveBeenCalledWith(args.restore))
    await userEvent.click(canvas.getByRole('button', { name: m.story__storage_explorer__zoomIn() }))
    await expect(args.onViewport).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 1 }))
  }}
/>

<!-- Graph mode names each group beside its color, and the switch reports the person's choice. -->
<Story name="A network with its legend" args={{ mode: 'graph', cards: network, links: ties, groups, emphasis: undefined, onModeChange: fn() }}
  play={async ({ args, canvas, userEvent }) => {
    const legend = canvas.getByRole('list', { name: m.story__storage_explorer__owners() })
    for (const group of groups) await expect(legend).toHaveTextContent(group.label)
    await expect(canvas.getByRole('button', { name: 'roles' })).toHaveAccessibleDescription(new RegExp(groups[1].label))
    await expect(canvas.getByRole('button', { name: m.story__storage_explorer__graph() })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: m.story__storage_explorer__cards() }))
    await expect(args.onModeChange).toHaveBeenCalledWith('cards')
  }}
/>

<!-- Focus lights up a dot's neighbors and fades the rest. The arrows walk between dots, and Enter opens one. -->
<Story name="Walk a network with the keyboard" args={{ mode: 'graph', cards: network, links: ties, groups, emphasis: undefined }}
  play={async ({ args, canvas, userEvent }) => {
    const hub = canvas.getByRole('button', { name: 'pages' })
    hub.focus()
    await waitFor(() => expect(canvas.getByRole('button', { name: 'roles' }).parentElement).toHaveClass('opacity-20'))
    await expect(canvas.getByRole('button', { name: 'blocks' }).parentElement).not.toHaveClass('opacity-20')
    for (const key of ['{ArrowRight}', '{ArrowDown}', '{ArrowLeft}', '{ArrowUp}']) {
      if (document.activeElement !== hub) break
      await userEvent.keyboard(key)
    }
    const reached = document.activeElement as HTMLElement
    await expect(reached).not.toBe(hub)
    await expect(reached).toHaveAttribute('data-diagram-card')
    await userEvent.keyboard('{Enter}')
    await expect(args.open).toHaveBeenCalledWith(reached.getAttribute('data-diagram-card'))
  }}
/>

<!-- A held dot follows the pointer and pulls its neighbors. Let go, it settles back among them instead of staying pinned. -->
<Story name="Drag a dot and let it go" args={{ mode: 'graph', cards: network, links: ties, groups, emphasis: undefined }}
  play={async ({ canvas }) => {
    const hub = canvas.getByRole('button', { name: 'pages' }), neighbor = canvas.getByRole('button', { name: 'blocks' })
    // The drawing comes to rest first.
    let last = ''
    await waitFor(() => {
      const now = hub.parentElement!.style.translate
      const still = now === last
      last = now
      expect(still).toBe(true)
    }, { timeout: 4000, interval: 200 })
    const [hubX] = placeOf(hub), [neighborX, neighborY] = placeOf(neighbor)
    const box = hub.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2
    const send = (type: string, dx: number) => (type === 'pointerdown' ? hub : document).dispatchEvent(new PointerEvent(type, {
      bubbles: true, button: 0, pointerType: 'mouse', buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, isPrimary: true, clientX: x + dx, clientY: y,
    }))
    send('pointerdown', 0)
    for (let step = 1; step <= 12; step++) {
      send('pointermove', step * 10)
      await new Promise(done => requestAnimationFrame(done))
    }
    await waitFor(() => expect(placeOf(hub)[0]).toBeGreaterThan(hubX + 40))
    // A neighbor ahead of the hub is pushed aside, one behind it is pulled along. Either way, it moves.
    await waitFor(() => expect(Math.hypot(placeOf(neighbor)[0] - neighborX, placeOf(neighbor)[1] - neighborY)).toBeGreaterThan(5))
    send('pointerup', 120)
    const dropped = placeOf(hub)[0]
    await waitFor(() => expect(placeOf(hub)[0]).toBeLessThan(dropped - 5), { timeout: 3000 })
  }}
/>
