/** Undo and redo over immutable versions. One edit, paste or import is one step. @module */
export interface Timeline<T> {
  readonly past: readonly T[]
  readonly current: T
  readonly future: readonly T[]
}

/** The number of earlier versions a table keeps. */
export const TIMELINE_LIMIT = 100

export function startTimeline<T>(current: T): Timeline<T> {
  return { past: [], current, future: [] }
}

/** A version equal to the current one adds no step. */
export function advance<T>(timeline: Timeline<T>, next: T, limit = TIMELINE_LIMIT): Timeline<T> {
  if (next === timeline.current) return timeline
  return { past: [...timeline.past, timeline.current].slice(-limit), current: next, future: [] }
}

export function undo<T>({ past, current, future }: Timeline<T>): Timeline<T> | undefined {
  if (!past.length) return
  return { past: past.slice(0, -1), current: past[past.length - 1], future: [current, ...future] }
}

export function redo<T>({ past, current, future }: Timeline<T>): Timeline<T> | undefined {
  if (!future.length) return
  return { past: [...past, current], current: future[0], future: future.slice(1) }
}
