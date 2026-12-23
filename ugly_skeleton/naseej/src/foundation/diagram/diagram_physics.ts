/**
 * The moving layout of the diagram's Graph mode: dots that push apart, lines that pull like springs, and a held dot
 * that drags its neighbors. Holds no page state, so a test can step it and read the positions.
 *
 * Rules:
 * - The same dots and lines give the same positions. Seeds come from the caller or a fixed spiral. (diagram_physics_plan.md)
 * - A change of dots keeps the positions and speeds of the dots that remain, so the drawing keeps its shape.
 * - A link to a busy dot pulls less, so a hub does not crush its neighbors.
 *
 * Not here: drawing, frames and the pointer. See diagram.svelte and diagram_motion.ts.
 * @module
 */
import type { Bounds, Point } from './diagram_layout'
import { simulate, type ForceSettings, type ForceSimulation } from '../../vendor/d3_force/index'

export type PhysicsDot = Readonly<{ id: string; radius: number; /** Where it starts, such as its ranked position. */ seed?: Point }>
export type PhysicsLine = Readonly<{ from: string; to: string }>

/** Steps that settle a drawing without showing the motion. */
export const SETTLE_STEPS = 300
/** The energy a held dot keeps the drawing at, so its neighbors follow. */
const HELD = 0.3
/** The energy after a change of dots, less than a fresh start so the shape stays. */
const CHANGED = 0.5

/** A dot grows with its links, so a table that many others use stands out. */
export function dotRadius(degree: number) {
  return Math.min(22, 6 + 2.4 * Math.sqrt(degree))
}

/** How many lines meet at each dot. A line from a dot to itself counts once. */
export function degrees(ids: readonly string[], lines: readonly PhysicsLine[]) {
  const count: Record<string, number> = Object.fromEntries(ids.map(id => [id, 0]))
  for (const { from, to } of lines) {
    if (!(from in count) || !(to in count)) continue
    count[from]++
    if (to !== from) count[to]++
  }
  return count
}

/** A golden-angle spiral: evenly spread starts with no randomness. */
function spiral(index: number): Point {
  const radius = 14 * Math.sqrt(0.5 + index), angle = index * Math.PI * (3 - Math.sqrt(5))
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }
}

/** `aspect` is the frame's width over its height. A wide frame pulls harder up and down, so the drawing spreads sideways. */
function settingsFor(count: Readonly<Record<string, number>>, aspect: number): ForceSettings {
  const stretch = Math.sqrt(Math.min(4, Math.max(0.25, aspect)))
  return {
    // Room around each dot for its name, so a settled drawing reads without crowding.
    distance: 80,
    pull: ({ from, to }) => 1 / Math.max(1, Math.min(count[from] ?? 1, count[to] ?? 1)),
    charge: -320, reach: 520, gap: 16, gravity: { x: 0.06 / stretch, y: 0.06 * stretch },
    alphaDecay: 0.03, velocityDecay: 0.35,
  }
}

export class DiagramPhysics {
  readonly radii: Readonly<Record<string, number>>
  readonly #simulation: ForceSimulation
  readonly #held = new Set<string>()

  /**
   * With `previous`, dots that remain keep where they are, and a new dot starts beside a neighbor that remains.
   * `aspect` is the frame's width over its height.
   */
  constructor(dots: readonly PhysicsDot[], lines: readonly PhysicsLine[], previous?: DiagramPhysics, { aspect = 1 } = {}) {
    const ids = new Set(dots.map(dot => dot.id))
    const joined = lines.filter(line => ids.has(line.from) && ids.has(line.to))
    this.radii = Object.fromEntries(dots.map(dot => [dot.id, dot.radius]))
    const before = previous?.positions() ?? {}, speeds = previous ? previous.#simulation.velocities() : {}
    const start = (dot: PhysicsDot, index: number): Point => {
      if (before[dot.id]) return before[dot.id]
      const neighbor = joined.map(line => line.from === dot.id ? line.to : line.to === dot.id ? line.from : '').find(id => before[id])
      if (neighbor) {
        const offset = spiral(index + 1)
        return { x: before[neighbor].x + offset.x * 0.5, y: before[neighbor].y + offset.y * 0.5 }
      }
      return dot.seed ?? spiral(index)
    }
    this.#simulation = simulate(dots.map((dot, index) => ({ id: dot.id, radius: dot.radius, at: start(dot, index) })), joined, settingsFor(degrees([...ids], joined), aspect), speeds)
    if (previous) this.#simulation.heat(CHANGED)
  }

  /** Each dot's center now. */
  positions(): Readonly<Record<string, Point>> {
    return this.#simulation.positions()
  }

  /** Whether another step would still move the dots. */
  get awake() {
    return this.#held.size > 0 || this.#simulation.alpha() >= this.#simulation.alphaMin()
  }

  /** One step of motion. Returns whether the drawing is still moving. */
  step() {
    if (!this.awake) return false
    this.#simulation.tick()
    return this.awake
  }

  /** Run the motion to its end at once, for reduced motion and for tests. */
  settle(steps = SETTLE_STEPS) {
    for (let at = 0; at < steps && this.awake; at++) this.#simulation.tick()
  }

  /** Hold a dot at a point. Its neighbors follow, and the rest move aside. */
  hold(id: string, at: Point) {
    this.#held.add(id)
    this.#simulation.fix(id, at)
    this.#simulation.heat(HELD, HELD)
  }

  /** Let a held dot go, so it settles back into the network. */
  release(id: string) {
    if (!this.#held.delete(id)) return
    this.#simulation.fix(id, null)
    if (!this.#held.size) this.#simulation.heat(HELD, 0)
  }

  /** Move a dot by an offset, without motion of the others, such as for reduced motion or a keyboard nudge. */
  shift(id: string, by: Point, { wake = true } = {}) {
    const at = this.positions()[id]
    if (!at) return
    this.#simulation.place(id, { x: at.x + by.x, y: at.y + by.y })
    if (wake) this.#simulation.heat(CHANGED * 0.4)
  }

  /** The box around every dot's circle. */
  bounds(): Bounds {
    const entries = Object.entries(this.positions())
    if (!entries.length) return { left: 0, top: 0, right: 0, bottom: 0 }
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const [id, { x, y }] of entries) {
      const radius = this.radii[id] ?? 0
      left = Math.min(left, x - radius)
      top = Math.min(top, y - radius)
      right = Math.max(right, x + radius)
      bottom = Math.max(bottom, y + radius)
    }
    return { left, top, right, bottom }
  }
}

/**
 * A straight line between two dots' edges, or a small loop for a dot joined to itself.
 * The line stops at the target's edge, so an arrow at its end touches the dot.
 */
export function dotLine(from: Point, to: Point, fromRadius: number, toRadius: number): string {
  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy)
  if (length < 0.01) {
    const r = Math.max(8, fromRadius * 0.8), top = from.y - fromRadius
    return `M${round(from.x - r * 0.6)},${round(top + 2)} C${round(from.x - r * 1.6)},${round(top - r * 2)} ${round(from.x + r * 1.6)},${round(top - r * 2)} ${round(from.x + r * 0.6)},${round(top + 2)}`
  }
  const ux = dx / length, uy = dy / length
  if (length <= fromRadius + toRadius) return `M${round(from.x)},${round(from.y)} L${round(to.x)},${round(to.y)}`
  return `M${round(from.x + ux * fromRadius)},${round(from.y + uy * fromRadius)} L${round(to.x - ux * (toRadius + 2))},${round(to.y - uy * (toRadius + 2))}`
}

const round = (value: number) => Math.round(value * 10) / 10
