<!--
@component
Cards joined by lines, or dots joined by springs. A person pans, zooms, drags and walks between items with the arrows.
Enter or a double click opens an item. Fixed cards open on a single click. The host supplies every word.

Rules:
- Cards, dots and lines are HTML and SVG, so text stays selectable, themed and readable aloud.
- The diagram opens at 75% zoom or more. When the whole drawing would be smaller, it centers the emphasized item, and Fit shows everything.
- Cards mode lays cards out in ranks, and cards glide to new places. Graph mode moves dots with physics. (diagram_physics_plan.md)
- A frame of motion writes styles straight to the page. Svelte renders only when the items, the links or the mode change.
- With reduced motion, the drawing shows its settled state at once.
- A group's color always comes with its name, in the legend and in what a screen reader hears.
- In Graph mode a name keeps a readable size when zoomed out, and never covers another name or a dot. The lit, emphasized and busiest dots keep their names first.
-->
<script lang="ts">
  import { setContext, untrack } from 'svelte'
  import { DiagramCardPart, DiagramSurface, DiagramWorld } from './diagram.parts'
  import { diagram, type DiagramActions, type DiagramMode as Mode } from './diagram.primitive'
  import { connection, LABEL, layoutDiagram, type Bounds, type Point } from './diagram_layout'
  import { frameLoop, Glide, reducedMotion } from './diagram_motion'
  import { degrees, DiagramPhysics, dotLine, dotRadius } from './diagram_physics'
  import { QuaternaryButton } from '../button/index.js'
  import { FitToScreenIcon, KeyIcon, RefreshIcon, ZoomInIcon, ZoomOutIcon } from '../icon/index.js'
  import { usePart, usePrimitive, type Viewport } from '../../vendor/ui_sdk/index'

  export type DiagramMode = Mode
  export type DiagramCard = Readonly<{
    id: string
    title: string
    /** Smaller text under the title, such as field names. */ lines?: readonly Readonly<{ text: string; key?: boolean }>[]
    /** A short value beside the title, such as a count. */ note?: string
    /** What a screen reader hears after the title. */ description?: string
    /** The ID of a group in `groups`. In Graph mode it picks the dot's color. */ group?: string
  }>
  export type DiagramGroup = Readonly<{ id: string; label: string }>
  export type DiagramMarker = 'none' | 'arrow' | 'one' | 'many' | 'zero_or_one' | 'zero_or_many' | 'one_or_many'
  export type DiagramLink = Readonly<{
    id: string; from: string; to: string
    /** Several `from` cards can share one `to`. */ many?: boolean
    /** The short name on the line. */ label?: string
    /** The full description announced on the source card. Defaults to the label. */ description?: string
    /** Source marker. Defaults to the crow's foot for many, otherwise none. */ start?: DiagramMarker
    /** Destination marker. Defaults to an arrow. */ end?: DiagramMarker
  }>
  export type DiagramTexts = Readonly<{
    zoomIn: string; zoomOut: string; fit: string; reset: string
    zoom: (percent: string) => string
    moved: (card: string) => string
    /** Names for the mode switch. Needed with `onModeChange`. */ modes?: Readonly<{ label: string; cards: string; graph: string }>
    /** The name of the legend of groups. */ groups?: string
  }>

  let { cards, links, texts, label, rtl = false, emphasis, open, empty, restore, onViewport, mode = 'cards', onModeChange, groups = [], fixedCards = false }: {
    /** Cards with stable IDs, localized titles and optional field lines. */ cards: readonly DiagramCard[]
    /** Directed connections. Each parallel link and self-link has its own ID. */ links: readonly DiagramLink[]
    /** Localized names for the controls and messages for assistive technology. */ texts: DiagramTexts
    /** The name of the region. */ label: string
    /** Ranks run from right to left. */ rtl?: boolean
    /** The card the drawing is about. It is outlined and opens in view. */ emphasis?: string
    /** Open an item by ID. */ open?: (id: string) => void
    /** Keep the automatic card layout. One click or Space opens a card. */ fixedCards?: boolean
    /** The pan and zoom to restore when opening a drawing. */ restore?: Viewport
    /** Remember the viewport for a return visit. */ onViewport?: (value: Viewport) => void
    /** Shown over the drawing, for example when no line joins the cards. */ empty?: string
    /** Cards in ranks, or dots that move with physics. */ mode?: DiagramMode
    /** Shows the mode switch, and hears the person's choice. */ onModeChange?: (mode: DiagramMode) => void
    /** Named groups in their legend order. Graph mode colors each dot by its card's group. */ groups?: readonly DiagramGroup[]
  } = $props()

  const WIDTH = 208, TITLE = 36, LINE = 20
  /** A dot's hit area is never smaller than this, whatever its drawn size. */
  const TARGET = 24
  const SERIES = ['bg-ui-series-1', 'bg-ui-series-2', 'bg-ui-series-3', 'bg-ui-series-4', 'bg-ui-series-5']
  const heightOf = (card: DiagramCard) => (fixedCards ? 76 : TITLE) + LINE * (card.lines?.length ?? 0) + (card.lines?.length ? 6 : 0)
  const instanceId = $props.id()
  /** The frame's size. */
  let width = $state(0), height = $state(0)
  const layout = $derived(layoutDiagram(cards.map(card => ({ id: card.id, width: WIDTH, height: heightOf(card) })), links, { mirror: rtl }))
  /** Cards a person moved. They stay where they were dropped until Reset. */
  let moved = $state.raw<Readonly<Record<string, Point>>>({})
  const positions = $derived(fixedCards ? layout.positions : { ...layout.positions, ...moved })

  // Cards glide to their places. A card a person just dropped stays where it fell.
  const glide = new Glide(untrack(() => positions))
  let shown = $state.raw<Readonly<Record<string, Point>>>(untrack(() => positions))
  let dropped = new Set<string>()
  $effect(() => {
    const target = positions
    untrack(() => {
      glide.aim(target, reducedMotion() ? 'all' : dropped)
      dropped = new Set()
      shown = glide.current
      loop.wake()
    })
  })

  // Graph mode: dots whose places come from the physics, written to the page on every frame.
  const degree = $derived(degrees(cards.map(card => card.id), links))
  const radius = (id: string) => dotRadius(degree[id] ?? 0)
  const sizeOf = (id: string) => Math.max(TARGET, radius(id) * 2)
  const groupOf = (card: DiagramCard) => groups.findIndex(group => group.id === card.group)
  const zeros = $derived(Object.fromEntries(cards.map(card => [card.id, { x: 0, y: 0 }])))
  /** Changes only when the drawing changes, not when a card's text does. */
  const graphKey = $derived(mode === 'graph' ? JSON.stringify([cards.map(card => card.id), links.map(link => [link.from, link.to])]) : '')
  let physics: DiagramPhysics | undefined
  let graphBounds = $state.raw<Bounds | undefined>()
  const dotElements = new Map<string, HTMLElement>(), lineElements = new Map<string, SVGPathElement>(), nameElements = new Map<string, HTMLElement>()
  let held: { key: string; base: Point } | undefined

  function paint() {
    if (!physics) return
    const at = physics.positions()
    for (const [id, element] of dotElements) {
      const point = at[id], size = sizeOf(id)
      if (point) element.style.translate = `${point.x - size / 2}px ${point.y - size / 2}px`
    }
    for (const link of links) {
      const element = lineElements.get(link.id), from = at[link.from], to = at[link.to]
      if (element && from && to) element.setAttribute('d', dotLine(from, to, radius(link.from), radius(link.to)))
    }
  }
  const track = <T extends Element>(elements: Map<string, T>, id: string) => (element: T) => {
    elements.set(id, element)
    paint()
    return () => {
      if (elements.get(id) === element) elements.delete(id)
    }
  }
  /** The physics waits for a frame with a size, since the frame's shape steers the layout. */
  const sized = $derived(width > 0 && height > 0)
  $effect(() => {
    if (!graphKey) {
      physics = undefined
      return
    }
    if (!sized) return
    untrack(() => {
      const seedOf = (id: string) => {
        const at = layout.positions[id], card = cards.find(item => item.id === id)
        return at && card ? { x: (at.x + WIDTH / 2) * 0.4, y: (at.y + heightOf(card) / 2) * 0.4 } : undefined
      }
      const dots = cards.map(card => ({ id: card.id, radius: radius(card.id), seed: seedOf(card.id) }))
      const previous = physics
      const aspect = width && height ? width / height : 1
      physics = new DiagramPhysics(dots, links, previous, { aspect })
      if (!previous) {
        // Frame the drawing where it will come to rest, so the dots settle into view.
        const probe = new DiagramPhysics(dots, links, undefined, { aspect })
        probe.settle()
        graphBounds = probe.bounds()
      }
      if (reducedMotion()) physics.settle()
      paint()
      loop.wake()
    })
  })

  /** Hide each name that would cover a name already kept or another dot. Cheap enough to run every few frames. */
  function declutter() {
    if (mode !== 'graph') return
    const hits = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const rank = (id: string) => (id === lit ? 2000 : 0) + (id === emphasis ? 1000 : 0) + (degree[id] ?? 0)
    const dots = [...dotElements].map(([id, element]) => [id, element.querySelector('[data-dot]')?.getBoundingClientRect()] as const)
    const kept: DOMRect[] = []
    for (const id of [...nameElements.keys()].sort((a, b) => rank(b) - rank(a))) {
      const element = nameElements.get(id)!
      element.removeAttribute('data-crowded')
      if (getComputedStyle(element).opacity === '0') continue
      const box = element.getBoundingClientRect()
      const crowded = kept.some(other => hits(box, other)) || dots.some(([other, dot]) => other !== id && dot && hits(box, dot))
      if (crowded && id !== lit) element.setAttribute('data-crowded', '')
      else kept.push(box)
    }
  }
  let frames = 0
  const loop = frameLoop(seconds => {
    if (mode === 'graph') {
      const moving = physics?.step() ?? false
      paint()
      if (!moving || ++frames % 8 === 0) declutter()
      return moving
    }
    const moving = glide.step(seconds)
    shown = glide.current
    return moving
  })
  $effect(() => () => loop.stop())

  const actions: DiagramActions = {
    fixedCards: () => mode === 'cards' && fixedCards,
    open: key => open?.(key),
    viewed(value) {
      onViewport?.(value)
      requestAnimationFrame(declutter)
    },
    moved(next, reason) {
      if (mode === 'graph') {
        if (reason === 'drag' || !physics) return
        for (const [key, by] of Object.entries(next)) if (by.x || by.y) physics.shift(key, by, { wake: !reducedMotion() })
        paint()
        loop.wake()
        return
      }
      dropped = new Set(Object.keys(next))
      moved = Object.fromEntries(Object.entries(next).filter(([key, at]) => {
        const laid = layout.positions[key]
        return laid && (laid.x !== at.x || laid.y !== at.y)
      }))
    },
    dragged(draft) {
      if (mode !== 'graph' || !physics) return
      const key = draft?.keys[0]
      if (draft && key) {
        held ??= { key, base: physics.positions()[key] ?? { x: 0, y: 0 } }
        const at = { x: held.base.x + draft.dx, y: held.base.y + draft.dy }
        if (reducedMotion()) {
          const now = physics.positions()[key] ?? at
          physics.shift(key, { x: at.x - now.x, y: at.y - now.y }, { wake: false })
        } else physics.hold(key, at)
      } else if (held) {
        physics.release(held.key)
        held = undefined
      }
      paint()
      loop.wake()
    },
    label: key => cards.find(card => card.id === key)?.title ?? key,
    zoomText: zoom => texts.zoom(new Intl.NumberFormat(document.documentElement.lang || undefined, { style: 'percent' }).format(zoom)),
    moveText: ({ label: name }) => texts.moved(name),
  }
  const handle = usePrimitive(diagram, () => ({ id: instanceId, mode, positions: mode === 'graph' ? zeros : shown, actions }))
  setContext(diagram, handle)
  const surface = usePart(handle, 'surface')
  const { viewport } = untrack(() => handle.api)

  const boxOf = (id: string) => {
    const card = cards.find(item => item.id === id), at = surface.state.positions[id] ?? positions[id]
    if (!card || !at) return
    const draft = surface.state.draft, shift = draft?.keys.includes(id) ? { x: draft.dx, y: draft.dy } : { x: 0, y: 0 }
    return { x: at.x + shift.x, y: at.y + shift.y, width: WIDTH, height: heightOf(card) }
  }
  const paths = $derived(mode === 'graph' ? [] : links.flatMap(link => {
    const from = boxOf(link.from), to = boxOf(link.to)
    if (!from || !to) return []
    return [{ ...link, ...connection(link, layout, from, to, rtl) }]
  }))
  const description = (card: DiagramCard) => [
    mode === 'graph' ? groups[groupOf(card)]?.label : undefined,
    card.description, ...links.filter(link => link.from === card.id && Object.hasOwn(layout.positions, link.to)).map(link => link.description ?? link.label),
  ].filter(Boolean).join(' ') || undefined
  const marker = (kind: DiagramMarker) => kind === 'none' ? undefined : `url(#${instanceId}-${kind})`

  // The neighborhood of the dot under the pointer or with focus stays bright, and the rest fades.
  let lit = $state<string>()
  const near = $derived(lit ? new Set([lit, ...links.flatMap(link => link.from === lit ? [link.to] : link.to === lit ? [link.from] : [])]) : undefined)
  $effect(() => {
    void lit
    if (mode === 'graph') requestAnimationFrame(declutter)
  })
  const legend = $derived(groups.filter(group => cards.some(card => card.group === group.id)))

  let framed: unknown
  /** Where the drawing is and the center of one item, in the current mode. */
  const extent = () => mode === 'graph' ? graphBounds ?? { left: 0, top: 0, right: 0, bottom: 0 } : layout.bounds
  const centerOf = (id: string): Point | undefined => {
    if (mode === 'graph') return physics?.positions()[id]
    const at = positions[id], card = cards.find(item => item.id === id)
    return at && card ? { x: at.x + WIDTH / 2, y: at.y + heightOf(card) / 2 } : undefined
  }
  /** Show the whole drawing, or the emphasized item when the whole would be too small to read. */
  function frame(whole = false) {
    if (!width || !height || !cards.length) return
    const bounds = extent(), padding = 32
    const fits = Math.min(1, (width - padding * 2) / Math.max(1, bounds.right - bounds.left), (height - padding * 2) / Math.max(1, bounds.bottom - bounds.top))
    // A network reads as a whole, so Graph mode always shows every dot.
    if (whole || fits >= 0.75 || mode === 'graph') {
      viewport.fit(bounds, { padding, maxZoom: 1 })
      return
    }
    const center = centerOf(emphasis ?? cards[0].id) ?? centerOf(cards[0].id) ?? { x: 0, y: 0 }, zoom = 0.75
    const x = width / 2 - center.x * zoom
    // Keep the end cards near their edge so the next step remains visible.
    viewport.setViewport({
      x: fixedCards ? Math.min(padding, Math.max(width - padding - bounds.right * zoom, x)) : x,
      y: height / 2 - center.y * zoom, zoom,
    })
  }
  /** After a switch of mode, keep the zoom and bring the same item, or the drawing's middle, to the middle. */
  function recenter() {
    const zoom = viewport.get().zoom, bounds = extent()
    const center = (emphasis && centerOf(emphasis)) || { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 }
    viewport.setViewport({ x: width / 2 - center.x * zoom, y: height / 2 - center.y * zoom, zoom })
  }
  // A new drawing frames itself once its frame has a size. A resize alone keeps where the person panned.
  let framedMode: DiagramMode | undefined
  $effect(() => {
    const now = mode === 'graph' ? graphBounds : layout
    if (width && height && now && framed !== now) {
      const switched = framedMode !== undefined && framedMode !== mode
      framed = now
      framedMode = mode
      untrack(() => {
        if (switched) recenter()
        else if (restore) viewport.setViewport(restore)
        else frame()
      })
    }
  })
  // Selection can also come from the host's keyboard-accessible step list.
  $effect(() => {
    if (!fixedCards || mode !== 'cards' || !emphasis || !sized) return
    const at = positions[emphasis], card = cards.find(item => item.id === emphasis)
    if (at && card) untrack(() => viewport.reveal(
      { left: at.x, top: at.y, right: at.x + WIDTH, bottom: at.y + heightOf(card) }, { padding: 24 }))
  })
  const zoomBy = (factor: number) => viewport.zoomBy(factor)
</script>

<div class="relative size-full min-h-0 overflow-hidden bg-ui-canvas" bind:clientWidth={width} bind:clientHeight={height}>
  <DiagramSurface role="region" aria-label={label} class="group/diagram size-full cursor-grab outline-none data-panning:cursor-grabbing" data-region="diagram" data-mode={mode}>
    <DiagramWorld>
      {#if mode === 'graph'}
        <svg class="pointer-events-none absolute top-0 left-0 overflow-visible" width="1" height="1" aria-hidden="true">
          <defs>
            <marker id="{instanceId}-dot-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M1,1 L9,5 L1,9" fill="none" stroke="context-stroke" stroke-width="1.5"/>
            </marker>
          </defs>
          {#each links as link (link.id)}
            <path {@attach track(lineElements, link.id)} fill="none" stroke-width="1.25" data-link={link.id} marker-end="url(#{instanceId}-dot-arrow)"
              class={['transition-[stroke,opacity] duration-150', near
                ? near.has(link.from) && near.has(link.to) && (link.from === lit || link.to === lit) ? 'stroke-ring' : 'stroke-muted-foreground opacity-15'
                : emphasis && (link.from === emphasis || link.to === emphasis) ? 'stroke-ring' : 'stroke-muted-foreground/50']}/>
          {/each}
        </svg>
        {#each cards as card (card.id)}
          <div {@attach track(dotElements, card.id)} role="presentation" class={['absolute top-0 left-0 transition-opacity duration-150', near && !near.has(card.id) && 'opacity-20']}
            onpointerenter={() => { lit = card.id }} onpointerleave={() => { if (lit === card.id) lit = undefined }}
            onfocusin={() => { lit = card.id }} onfocusout={() => { if (lit === card.id) lit = undefined }}>
            <DiagramCardPart value={card.id} width={sizeOf(card.id)} height={sizeOf(card.id)} role="button" aria-description={description(card)} title={card.title}
              class="group/dot flex cursor-pointer items-center justify-center rounded-full outline-none select-none focus-visible:ring-2 focus-visible:ring-ring">
              <span aria-hidden="true" data-dot style="width: {radius(card.id) * 2}px; height: {radius(card.id) * 2}px"
                class={['rounded-full border-2 border-ui-canvas shadow-xs transition-transform duration-150 group-hover/dot:scale-115 group-data-dragging/dot:scale-125',
                  SERIES[groupOf(card) % SERIES.length] ?? 'bg-muted-foreground', card.id === emphasis && 'outline-2 outline-offset-1 outline-ring']}></span>
              <bdi {@attach track(nameElements, card.id)} dir="auto" style="font-size: max(0.75rem, calc(0.6875rem / var(--diagram-zoom, 1)))" class={['pointer-events-none absolute top-full data-crowded:opacity-0! left-1/2 mt-0.5 max-w-[14em] -translate-x-1/2 truncate rounded-sm bg-ui-canvas/80 px-1 leading-tight whitespace-nowrap text-foreground',
                near && !near.has(card.id) ? 'opacity-0'
                : lit === card.id || card.id === emphasis || (degree[card.id] ?? 0) >= 4 ? 'opacity-100' : 'opacity-0 group-data-near/diagram:opacity-100']}>{card.title}{#if card.note}<span class="ms-1 text-muted-foreground tabular-nums">{card.note}</span>{/if}</bdi>
            </DiagramCardPart>
          </div>
        {/each}
      {:else}
        <svg class="pointer-events-none absolute top-0 left-0 overflow-visible" width="1" height="1" aria-hidden="true">
          <defs>
            <marker id="{instanceId}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M1,1 L9,5 L1,9" fill="none" stroke="context-stroke" stroke-width="1.5"/>
            </marker>
            {#each ['one', 'many', 'zero_or_one', 'zero_or_many', 'one_or_many'] as kind (kind)}
              <marker id="{instanceId}-{kind}" viewBox="0 0 24 12" refX="23" refY="6" markerWidth="20" markerHeight="10" orient="auto-start-reverse">
                <path d={kind.endsWith('many') ? 'M23,1 L13,6 M23,6 L13,6 M23,11 L13,6' : 'M17,1 V11'}
                  fill="none" stroke="context-stroke" stroke-width="1.3"/>
                {#if kind.startsWith('zero')}
                  <circle cx="7" cy="6" r="4" class="fill-ui-canvas" stroke="context-stroke" stroke-width="1.3"/>
                {:else if kind === 'one_or_many'}
                  <path d="M9,1 V11" stroke="context-stroke" stroke-width="1.3"/>
                {/if}
              </marker>
            {/each}
          </defs>
          {#each paths as path (path.id)}
            <path d={path.d} fill="none" stroke-width="1.5" data-link={path.id}
              class={emphasis && (path.from === emphasis || path.to === emphasis) ? 'stroke-ring' : 'stroke-muted-foreground/60'}
              marker-end={marker(path.end ?? 'arrow')} marker-start={marker(path.start ?? (path.many ? 'many' : 'none'))}/>
          {/each}
          {#each paths as path (path.id)}
            {#if path.label && path.center}
              <foreignObject x={path.center.x - LABEL.width / 2} y={path.center.y - LABEL.height / 2} width={LABEL.width} height={LABEL.height}>
                <div class="flex size-full items-center justify-center">
                  <bdi dir="auto" class="truncate rounded-md border border-border bg-background px-2 py-0.5 text-xs text-foreground">{path.label}</bdi>
                </div>
              </foreignObject>
            {/if}
          {/each}
        </svg>
        {#each cards as card (card.id)}
          <DiagramCardPart value={card.id} width={WIDTH} height={heightOf(card)} role="button" aria-description={description(card)}
            title={card.title}
            class={['flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-background text-start text-foreground shadow-xs outline-none select-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring hover:shadow-md data-dragging:shadow-lg',
              card.id === emphasis ? 'border-ring ring-1 ring-ring' : 'border-border hover:border-muted-foreground/50']}>
            <span class={['flex shrink-0 gap-2 px-3',fixedCards?'h-[76px] items-start pt-2.5':'h-9 items-center']}>
              <bdi dir="auto" class={['min-w-0 flex-1 font-medium',fixedCards?'line-clamp-3 text-sm leading-5 wrap-anywhere':'truncate']}>{card.title}</bdi>
              {#if card.note}<span class="shrink-0 text-xs text-muted-foreground tabular-nums">{card.note}</span>{/if}
            </span>
            {#each card.lines ?? [] as line, at (at)}
              <span class="flex h-5 shrink-0 items-center gap-1.5 px-3 text-xs text-muted-foreground [&>svg]:size-3 [&>svg]:shrink-0">
                {#if line.key}<KeyIcon/>{/if}<bdi dir="auto" class="min-w-0 truncate">{line.text}</bdi>
              </span>
            {/each}
          </DiagramCardPart>
        {/each}
      {/if}
    </DiagramWorld>
  </DiagramSurface>
  {#if empty}<p class="pointer-events-none absolute inset-x-0 top-3 text-center text-xs text-muted-foreground" role="status">{empty}</p>{/if}
  {#if mode === 'graph' && legend.length}
    <ul aria-label={texts.groups} class="pointer-events-none absolute start-3 bottom-3 flex max-w-[60%] flex-wrap gap-x-3 gap-y-1 rounded-lg border border-border bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground shadow-xs">
      {#each legend as group (group.id)}
        <li class="flex items-center gap-1.5">
          <span aria-hidden="true" class={['size-2.5 rounded-full', SERIES[groups.indexOf(group) % SERIES.length]]}></span><bdi dir="auto">{group.label}</bdi>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="absolute end-3 bottom-3 flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5 shadow-xs print:hidden">
    {#if onModeChange && texts.modes}
      <div role="group" aria-label={texts.modes.label} class="flex items-center gap-0.5 border-e border-border pe-0.5">
        {#each [['cards', texts.modes.cards], ['graph', texts.modes.graph]] as const as [value, name] (value)}
          <QuaternaryButton size="sm" class="aria-pressed:bg-muted" aria-pressed={mode === value} label={name} onclick={() => onModeChange(value)}/>
        {/each}
      </div>
    {/if}
    <QuaternaryButton size="sm" icon={ZoomOutIcon} label={texts.zoomOut} onclick={() => zoomBy(1 / 1.25)}/>
    <QuaternaryButton size="sm" icon={ZoomInIcon} label={texts.zoomIn} onclick={() => zoomBy(1.25)}/>
    <QuaternaryButton size="sm" icon={FitToScreenIcon} label={texts.fit} onclick={() => frame(true)}/>
    {#if mode === 'cards' && !fixedCards && Object.keys(moved).length}<QuaternaryButton size="sm" icon={RefreshIcon} label={texts.reset} onclick={() => { moved = {} }}/>{/if}
  </div>
</div>
