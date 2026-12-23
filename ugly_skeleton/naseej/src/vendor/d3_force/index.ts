/**
 * The adapter for `d3-force`. Naseej imports d3-force only from this module, and only for positions:
 * d3-force draws nothing, so focus, themes and Arabic text stay with the components.
 *
 * Rules:
 * - The simulation never starts its own timer. The caller ticks it, so it can pause, test and honor reduced motion.
 * - Randomness comes from a fixed seed, so the same input gives the same positions.
 *
 * Not here: which forces a diagram wants and how strong they are. See the diagram's physics module.
 * @module
 */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'

export type ForcePoint = Readonly<{ x: number; y: number }>
export type ForceNode = Readonly<{ id: string; radius: number; at: ForcePoint }>
export type ForceEdge = Readonly<{ from: string; to: string }>
export type ForceSettings = Readonly<{
  /** Rest length of each link. */ distance: number
  /** Link pull for an edge, often weaker for busy nodes. */ pull: (edge: ForceEdge) => number
  /** Repulsion between every two nodes, negative to push apart. */ charge: number
  /** Beyond this distance nodes stop pushing each other. */ reach: number
  /** Space kept between two nodes' circles. */ gap: number
  /** Pull toward the center along each axis, so separate groups stay in view. */ gravity: ForcePoint
  alphaDecay: number
  velocityDecay: number
}>

type Body = SimulationNodeDatum & { id: string; radius: number }
type Tie = { source: string | Body; target: string | Body; pull: number }

/** A force simulation behind plain methods. Positions are node centers. */
export type ForceSimulation = Readonly<{
  /** Advance by `count` steps. */ tick(count?: number): void
  /** How much energy is left. It falls toward the target after each step. */ alpha(): number
  /** The energy below which the simulation counts as settled. */ alphaMin(): number
  /** Add energy, and the level it settles at, such as 0.3 while a node is held. */ heat(alpha: number, target?: number): void
  /** Each node's center now. */ positions(): Readonly<Record<string, ForcePoint>>
  /** Each node's speed now. */ velocities(): Readonly<Record<string, ForcePoint>>
  /** Fix a node at a point, or let it go with `null`. */ fix(id: string, at: ForcePoint | null): void
  /** Put a node at a point without fixing it, and stop its motion. */ place(id: string, at: ForcePoint): void
}>

/** A small fixed-seed generator, so jiggle on stacked nodes is the same on every run. */
function seeded(seed = 1) {
  let state = seed >>> 0
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32
}

export function simulate(nodes: readonly ForceNode[], edges: readonly ForceEdge[], settings: ForceSettings, velocity: Readonly<Record<string, ForcePoint>> = {}): ForceSimulation {
  const bodies: Body[] = nodes.map(({ id, radius, at }) => ({ id, radius, x: at.x, y: at.y, vx: velocity[id]?.x ?? 0, vy: velocity[id]?.y ?? 0 }))
  const byId = new Map(bodies.map(body => [body.id, body]))
  const ties: Tie[] = edges.filter(edge => edge.from !== edge.to && byId.has(edge.from) && byId.has(edge.to)).map(edge => ({ source: edge.from, target: edge.to, pull: settings.pull(edge) }))
  const simulation = forceSimulation<Body>(bodies).stop()
    .randomSource(seeded())
    .alphaDecay(settings.alphaDecay)
    .velocityDecay(settings.velocityDecay)
    .force('link', forceLink<Body, Tie & { source: Body; target: Body }>(ties as never).id(body => body.id).distance(settings.distance).strength(tie => tie.pull))
    .force('charge', forceManyBody<Body>().strength(settings.charge).distanceMax(settings.reach))
    .force('collide', forceCollide<Body>(body => body.radius + settings.gap).iterations(2))
    .force('x', forceX<Body>(0).strength(settings.gravity.x))
    .force('y', forceY<Body>(0).strength(settings.gravity.y))
  const point = (body: Body, x: 'x' | 'vx', y: 'y' | 'vy') => ({ x: body[x] ?? 0, y: body[y] ?? 0 })
  return {
    tick: (count = 1) => { simulation.tick(count) },
    alpha: () => simulation.alpha(),
    alphaMin: () => simulation.alphaMin(),
    heat(alpha, target = 0) {
      simulation.alpha(Math.max(simulation.alpha(), alpha)).alphaTarget(target)
    },
    positions: () => Object.fromEntries(bodies.map(body => [body.id, point(body, 'x', 'y')])),
    velocities: () => Object.fromEntries(bodies.map(body => [body.id, point(body, 'vx', 'vy')])),
    fix(id, at) {
      const body = byId.get(id)
      if (!body) return
      body.fx = at?.x ?? null
      body.fy = at?.y ?? null
    },
    place(id, at) {
      const body = byId.get(id)
      if (!body) return
      Object.assign(body, { x: at.x, y: at.y, vx: 0, vy: 0 })
    },
  }
}
