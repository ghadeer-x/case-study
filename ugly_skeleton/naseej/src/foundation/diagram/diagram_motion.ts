/**
 * Motion over time for the diagram: springs that carry cards to new places, a frame loop that sleeps when nothing
 * moves, and the reduced-motion check.
 *
 * Rules:
 * - With reduced motion, everything jumps to its end. (diagram_physics_plan.md, Motion rules)
 * - A loop runs only while something moves, and stops when the page hides it.
 *
 * Not here: where things should end up. See diagram_layout.ts and diagram_physics.ts.
 * @module
 */
import type { Point } from './diagram_layout'

/** Whether the person asked for less motion. Checked at each use, so a change applies at once. */
export function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** How springy a glide is. A little bounce, settled in about half a second. */
const STIFFNESS = 170, DAMPING = 20, REST = 0.1

/**
 * Points that spring toward their targets. A new key starts at its target, a removed key leaves at once,
 * and a key listed in `jump` moves without motion, such as a card a person just dropped.
 */
export class Glide {
  #current: Record<string, Point> = {}
  #speed: Record<string, Point> = {}
  #target: Record<string, Point> = {}

  constructor(start: Readonly<Record<string, Point>>) {
    this.#target = { ...start }
    this.#current = { ...start }
  }

  get current(): Readonly<Record<string, Point>> {
    return this.#current
  }

  aim(target: Readonly<Record<string, Point>>, jump: ReadonlySet<string> | 'all' = new Set()) {
    const current: Record<string, Point> = {}, speed: Record<string, Point> = {}
    for (const [key, at] of Object.entries(target)) {
      const still = jump === 'all' || jump.has(key) || !this.#current[key]
      current[key] = still ? at : this.#current[key]
      speed[key] = still ? { x: 0, y: 0 } : this.#speed[key] ?? { x: 0, y: 0 }
    }
    this.#target = { ...target }
    this.#current = current
    this.#speed = speed
  }

  /** Advance by `seconds`. Returns whether any point still moves. */
  step(seconds: number) {
    const dt = Math.min(seconds, 1 / 30)
    let moving = false
    const next: Record<string, Point> = {}
    for (const [key, target] of Object.entries(this.#target)) {
      const at = this.#current[key] ?? target, speed = this.#speed[key] ?? { x: 0, y: 0 }
      const vx = speed.x + ((target.x - at.x) * STIFFNESS - speed.x * DAMPING) * dt
      const vy = speed.y + ((target.y - at.y) * STIFFNESS - speed.y * DAMPING) * dt
      const x = at.x + vx * dt, y = at.y + vy * dt
      const resting = Math.abs(target.x - x) < REST && Math.abs(target.y - y) < REST && Math.abs(vx) < REST * 10 && Math.abs(vy) < REST * 10
      next[key] = resting ? target : { x, y }
      this.#speed[key] = resting ? { x: 0, y: 0 } : { x: vx, y: vy }
      moving ||= !resting
    }
    this.#current = next
    return moving
  }
}

/**
 * Calls `frame` on each animation frame with the seconds since the last one, until it returns false.
 * `wake` starts it again. `stop` ends it for good.
 */
export function frameLoop(frame: (seconds: number) => boolean) {
  let handle = 0, last = 0, stopped = false
  const run = (time: number) => {
    const seconds = last ? (time - last) / 1000 : 1 / 60
    last = time
    handle = frame(seconds) && !stopped ? requestAnimationFrame(run) : 0
    if (!handle) last = 0
  }
  return {
    wake() {
      if (!handle && !stopped) handle = requestAnimationFrame(run)
    },
    stop() {
      stopped = true
      cancelAnimationFrame(handle)
      handle = 0
    },
  }
}
