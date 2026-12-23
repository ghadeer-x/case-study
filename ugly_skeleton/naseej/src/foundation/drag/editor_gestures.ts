/**
 * SDK motion for in-flow items whose owner reconciles their DOM on commit.
 * Drafts only mark the proposed destination or change image attributes.
 * @module
 */
import {
  createReorder, createResize, createTreeReorder, definePrimitive,
  type ReorderDraft, type ReorderMessage, type ResizeBox, type ResizeDraft,
  type TreeReorderDraft, type TreeReorderMessage, type TreeReorderRow,
} from '../../vendor/ui_sdk/index.js'

export type MoveAnnouncement = ReorderMessage | TreeReorderMessage
export type TreeRow = TreeReorderRow

/** Size an in-flow box from either physical edge while the SDK handles cancellation and capture. */
export function edgeGesture(options: {
  box(): ResizeBox
  disabled(): boolean
  minWidth?: number
  maxWidth(): number
  preview(width?: number): void
  commit(width: number): boolean
  message(width: number): string
}) {
  let origin: ResizeBox
  function measure() {
    const { x, y, width, height } = options.box()
    origin = { x, y, width, height }
  }
  const instance = definePrimitive({
    name: 'edge-resize',
    state: () => ({ draft: null as ResizeDraft | null }),
    live: ['draft'],
    api: context => ({
      resize: createResize(context, {
        boxes: () => ({ item: origin }),
        draft: 'draft',
        disabled: options.disabled,
        min: () => ({ width: Math.min(options.minWidth ?? 40, options.maxWidth()), height: 1 }),
        max: () => ({ width: options.maxWidth(), height: Number.MAX_SAFE_INTEGER }),
        aspect: () => {
          const { width, height } = origin
          return width && height ? width / height : undefined
        },
        step: () => 1,
        largeStep: () => 10,
        onDraftChange: draft => options.preview(draft ? Math.round(draft.box.width) : undefined),
        set: boxes => options.commit(Math.round(boxes.item.width)),
        message: ({ box }) => options.message(Math.round(box.width)),
      }),
    }),
    slots: () => ({}),
  })({ id: crypto.randomUUID() })
  function pointerdown(event: PointerEvent, element: HTMLElement, direction: 'e' | 'w') {
    measure()
    instance.api.resize.pointerdown(event, 'item', direction, element)
  }
  return {
    pointerdown,
    connect(element: HTMLElement, direction: 'e' | 'w') {
      element.dataset.resizeHandle = direction
      element.onpointerdown = event => pointerdown(event, element, direction)
      element.onkeydown = event => {
        measure()
        if (instance.api.resize.keydown(event, 'item', direction)) event.stopPropagation()
      }
    },
    destroy: () => instance.destroy(),
  }
}

/** Reorder one axis by stable identity, leaving the original elements in place until drop. */
export function axisGesture(options: {
  keys: string[]
  orientation: 'horizontal' | 'vertical'
  disabled(key: string): boolean
  preview(draft: ReorderDraft | null): void
  commit(keys: string[]): boolean
  message(change: MoveAnnouncement): string
}) {
  const instance = definePrimitive({
    name: 'axis-reorder',
    state: () => ({ order: options.keys, draft: null as ReorderDraft | null }),
    api: context => ({
      axis: createReorder(context, {
        slot: 'item', key: 'order', draft: 'draft', preview: true,
        orientation: () => options.orientation,
        disabled: item => options.disabled(item.key),
        message: options.message,
        set: keys => {
          if (!options.commit(keys)) return false
          context.store.set({ order: keys })
          return true
        },
      }),
    }),
    slots: slot => ({ item: slot<{ value: string }>({ props: { value: 'string' } }) }),
  })({ id: crypto.randomUUID() })
  const unsubscribe = instance.subscribe(() => options.preview(instance.get().draft))
  const disposers = options.keys.map(key => ({ key, cleanup: () => {} }))
  return {
    bind(element: HTMLElement, key: string) {
      const entry = disposers.find(binding => binding.key === key)
      if (entry) entry.cleanup = instance.api.axis.bind(element, { key, props: { value: key } })
    },
    pointerdown(event: PointerEvent, key: string) { instance.api.axis.pointerdown(event, key) },
    keydown(event: KeyboardEvent, key: string) { return instance.api.axis.keydown(event, key) },
    destroy() {
      unsubscribe()
      instance.api.axis.cancel()
      disposers.forEach(entry => entry.cleanup())
      instance.destroy()
    },
  }
}

/** Move a nested group by parent and sibling position. The owner validates each destination. */
export function treeGesture(options: {
  rows: TreeRow[]
  preview(draft: TreeReorderDraft | null): void
  commit(key: string, parent: string | null, index: number): boolean
  message(change: MoveAnnouncement): string
}) {
  const instance = definePrimitive({
    name: 'tree-reorder',
    state: () => ({ rows: options.rows, draft: null as TreeReorderDraft | null }),
    api: context => ({
      tree: createTreeReorder(context, {
        key: 'rows', draft: 'draft', preview: true,
        message: options.message,
        set: (rows, { key, parent, index }) => {
          if (!options.commit(key, parent, index)) return false
          context.store.set({ rows })
          return true
        },
      }),
    }),
    slots: () => ({}),
  })({ id: crypto.randomUUID() })
  const unsubscribe = instance.subscribe(() => options.preview(instance.get().draft))
  const dispose: (() => void)[] = []
  return {
    bind(element: HTMLElement, key: string) { dispose.push(instance.api.tree.bind(element, key)) },
    pointerdown(event: PointerEvent, key: string) { instance.api.tree.pointerdown(event, key) },
    keydown(event: KeyboardEvent, key: string) { return instance.api.tree.keydown(event, key) },
    destroy() {
      unsubscribe()
      instance.api.tree.cancel()
      dispose.forEach(fn => fn())
      instance.destroy()
    },
  }
}
