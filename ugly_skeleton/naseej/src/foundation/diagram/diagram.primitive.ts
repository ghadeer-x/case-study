/**
 * Pan, zoom, drag and keyboard focus for one diagram of cards. The component draws the cards and lines.
 *
 * `createViewport`, `createMove` and `spatialMove` are experimental in UI SDK. Keep them inside this file, so an
 * upgrade breaks in one place.
 *
 * Rules:
 * - In Cards mode a drop moves cards through `positions`. In Graph mode the host's physics owns where dots are:
 *   a drag reaches the host through `dragged`, and positions stay at zero.
 * @module
 */
import {
  createMove, createRovingFocus, createViewport, css, definePrimitive, live, spatialMove,
  type MoveDraft, type MoveMessage, type MovePoint, type MoveReason, type Viewport,
} from '../../vendor/ui_sdk/index'

/** What the diagram asks of its host. */
export interface DiagramActions {
  fixedCards(): boolean
  open(key: string): void
  viewed(viewport: Viewport): void
  /** Every position after a drag or a nudge. */ moved(positions: Readonly<Record<string, MovePoint>>, reason: MoveReason): void
  /** A drag in progress, with `null` when it ends. */ dragged(draft: MoveDraft | null): void
  label(key: string): string
  zoomText(zoom: number): string
  moveText(message: MoveMessage): string
}

export type DiagramMode = 'cards' | 'graph'

export interface DiagramOptions {
  mode: DiagramMode
  positions: Readonly<Record<string, MovePoint>>
  actions: DiagramActions
}

export interface DiagramState {
  viewport: Viewport
  positions: Record<string, MovePoint>
  draft: MoveDraft | null
  focused: string | null
}

/** Zoom limits. Below a fifth, a name cannot be read. */
const MIN_ZOOM = 0.2, MAX_ZOOM = 2
/** From this zoom on, every dot's name shows in Graph mode. */
const NEAR = 0.8

export const diagram = definePrimitive({
  name: 'diagram',
  options: { mode: 'value', positions: 'value', actions: 'value' },
  state: (options: DiagramOptions): DiagramState => ({
    viewport: { x: 0, y: 0, zoom: 1 }, positions: { ...options.positions }, draft: null, focused: null,
  }),
  sync: options => ({ positions: { ...options.positions } }),
  live: ['viewport'],

  api: context => {
    const actions = () => context.options().actions
    const viewport = createViewport(context, {
      key: 'viewport', surface: () => context.element('surface'),
      minZoom: () => MIN_ZOOM, maxZoom: () => MAX_ZOOM, message: zoom => actions().zoomText(zoom),
      set(value) {
        context.store.set({ viewport: value })
        actions().viewed(value)
        return true
      },
    })
    const move = createMove(context, {
      key: 'positions', draft: 'draft',
      set(value, { reason }) {
        if (context.options().mode === 'cards') context.store.set({ positions: value })
        actions().moved(value, reason)
        return true
      },
      onDraftChange: draft => actions().dragged(draft),
      scale: () => viewport.get().zoom,
      label: key => actions().label(key),
      message: message => actions().moveText(message),
    })
    const roving = createRovingFocus(context, { slot: 'card', key: 'focused', move: spatialMove() })
    return {
      viewport, move, roving,
      mode: () => context.options().mode,
      fixed: () => actions().fixedCards(),
      open: (key: string) => actions().open(key),
      /** A press on empty space or on a line pans. A press on a card belongs to the card. */
      pans: (event: PointerEvent) => !(event.target instanceof Element && event.target.closest('[data-diagram-card]')),
    }
  },

  slots: slot => ({
    // The surface takes the gestures and lines, and the state that the lines read.
    surface: slot<object, Pick<DiagramState, 'positions' | 'draft'>>({
      attrs: () => ({ style: css({ position: 'relative', overflow: 'clip', 'touch-action': 'none' }) }),
      state: ({ positions, draft }) => ({ positions, draft }),
      on: {
        wheel: (event, { api }) => api.viewport.wheel(event),
        pointerdown: (event, { api }) => {
          if (event.button === 0 && api.pans(event)) api.viewport.pointerdown(event)
        },
      },
      live: live(state => ({ 'data-near': state.viewport.zoom >= NEAR ? '' : undefined })),
      bind: (element, { api }) => api.viewport.bindPan(element),
    }),
    world: slot({
      attrs: () => ({ style: css({ position: 'absolute', left: '0', top: '0' }) }),
      // `--diagram-zoom` lets a name keep its size on screen when the drawing shrinks.
      live: live((state, { api }) => ({ style: `${api.viewport.style(state)};--diagram-zoom:${state.viewport.zoom}` })),
    }),
    // The key travels as `value`. As `id` it would reach the page, where two diagrams repeat it.
    card: slot<{ value: string; width: number; height: number }, { dragging: boolean }>({
      props: { value: 'string', width: 'number', height: 'number' },
      attrs: (state, part) => {
        const at = state.positions[part.key] ?? { x: 0, y: 0 }
        return {
          tabindex: part.api.roving.tabIndex(state, part),
          'data-diagram-card': part.key,
          style: css({ position: 'absolute', left: `${at.x}px`, top: `${at.y}px`, width: `${part.props.width}px`, height: `${part.props.height}px` }),
        }
      },
      live: live((state, { key, api }) => ({ style: api.mode() === 'cards' ? api.move.style(state, key) : undefined })),
      state: (state, { key, api }) => ({ dragging: api.move.dragging(state, key) }),
      on: {
        keydown(event, { el, api, key }) {
          if ((event.key === 'Enter' || (api.fixed() && event.key === ' ')) && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
            event.preventDefault()
            api.open(key)
          } else if ((api.fixed() || !api.move.keydown(event, key)) && !api.viewport.keydown(event) && el) api.roving.keydown(event, el)
        },
        pointerdown(event, { el, api, key }) {
          if (!api.fixed() && event.button === 0 && el) api.move.pointerdown(event, key, el)
        },
        click(event, { api, key }) {
          if (api.fixed() && event.detail < 2) api.open(key)
        },
        dblclick(_event, { api, key }) {
          if (!api.fixed()) api.open(key)
        },
        focus(_event, { el, api }) {
          if (el) api.viewport.reveal(api.viewport.rectOf(el), { padding: 24 })
        },
      },
      bind: (element, part) => part.api.roving.bind(element, part),
    }),
  }),
})
