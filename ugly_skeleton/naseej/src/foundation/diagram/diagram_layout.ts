/**
 * Where each card of a diagram goes and the path of each line. Pure, so a test can check it without a page.
 * @module
 */
import { layered, type Point } from '../../vendor/dagre/index'

export type { Point }
export type LayoutCard = Readonly<{ id: string; width: number; height: number }>
export type LayoutLine = Readonly<{ id: string; from: string; to: string; label?: string }>
export type Bounds = Readonly<{ left: number; top: number; right: number; bottom: number }>
export type Layout = Readonly<{
  positions: Readonly<Record<string, Point>>
  /** Lines that join two cards. A line from a card to itself has no route. */ routes: Readonly<Record<string, readonly Point[]>>
  /** Label centers, including labels on self-links. */ labels: Readonly<Record<string, Point>>
  /** Lane offsets for parallel links while a card moves. */ offsets: Readonly<Record<string, number>>
  bounds: Bounds
}>

/** Space between connected groups, which sit side by side. */
const GROUP_GAP = 64
export const LABEL = { width: 144, height: 32 }

/**
 * Lay out each connected group on its own and place the groups side by side, the largest first.
 * One layout for all of them would stack the groups into a tall column. With `mirror`, ranks run from right to left.
 */
export function layoutDiagram(cards: readonly LayoutCard[], lines: readonly LayoutLine[], { mirror = false } = {}): Layout {
  const known = new Set(cards.map(card => card.id))
  const joined = lines.filter(line => known.has(line.from) && known.has(line.to))
  const neighbors = new Map(cards.map(card => [card.id, [] as string[]]))
  const bundleKey = ({ from, to }: LayoutLine) => JSON.stringify([from, to].sort())
  const bundles = new Map<string, LayoutLine[]>()
  for (const line of joined) {
    const { from, to } = line
    neighbors.get(from)!.push(to)
    neighbors.get(to)!.push(from)
    const key = bundleKey(line)
    const bundle = bundles.get(key) ?? []
    bundle.push(line)
    bundles.set(key, bundle)
  }
  const groups: LayoutCard[][] = [], seen = new Set<string>()
  for (const card of cards) {
    if (seen.has(card.id)) continue
    const members = new Set([card.id]), waiting = [card.id]
    seen.add(card.id)
    while (waiting.length) for (const next of neighbors.get(waiting.pop()!)!) if (!seen.has(next)) {
      seen.add(next)
      members.add(next)
      waiting.push(next)
    }
    groups.push(cards.filter(item => members.has(item.id)))
  }
  // A stable sort keeps equal groups in the order of their first card.
  groups.sort((a, b) => b.length - a.length)

  const positions: Record<string, Point> = {}, routes: Record<string, Point[]> = {}, labels: Record<string, Point> = {}
  let start = 0, bottom = 0
  for (const group of groups) {
    const ids = new Set(group.map(card => card.id))
    const edges = joined.filter(line => ids.has(line.from)).map(line => {
      const parallelLoops = line.from === line.to && bundles.get(bundleKey(line))!.length > 1
      return { ...line, labelSize: line.label || parallelLoops ? LABEL : undefined }
    })
    const laid = layered(group, edges, { node: 16, rank: 72 })
    for (const [id, { x, y }] of Object.entries(laid.nodes)) positions[id] = { x: start + x, y }
    for (const [id, points] of Object.entries(laid.edges)) routes[id] = points.map(({ x, y }) => ({ x: start + x, y }))
    for (const [id, { x, y }] of Object.entries(laid.labels)) labels[id] = { x: start + x, y }
    start += laid.width + GROUP_GAP
    bottom = Math.max(bottom, laid.height)
  }
  const right = Math.max(0, start - GROUP_GAP)
  if (mirror) {
    const widths = new Map(cards.map(card => [card.id, card.width]))
    for (const [id, { x, y }] of Object.entries(positions)) positions[id] = { x: right - x - widths.get(id)!, y }
    for (const [id, points] of Object.entries(routes)) routes[id] = points.map(({ x, y }) => ({ x: right - x, y }))
    for (const [id, { x, y }] of Object.entries(labels)) labels[id] = { x: right - x, y }
  }
  const offsets: Record<string, number> = {}
  const row = ({ id }: LayoutLine) => labels[id]?.y ?? routes[id]?.[1]?.y ?? 0
  for (const bundle of bundles.values()) {
    const spacing = bundle.some(line => line.label) ? LABEL.height + 8 : 12
    bundle.sort((a, b) => row(a) - row(b))
    bundle.forEach(({ id }, index) => { offsets[id] = (index - (bundle.length - 1) / 2) * spacing })
  }
  return { positions, routes, labels, offsets, bounds: { left: 0, top: 0, right, bottom } }
}

type Box = Readonly<{ x: number; y: number; width: number; height: number }>

/** An SVG path through a route, with rounded bends. */
export function pathThrough(points: readonly Point[]) {
  if (points.length < 2) return ''
  let path = `M${points[0].x},${points[0].y}`
  for (let at = 1; at < points.length - 1; at++) {
    const bend = points[at], next = points[at + 1]
    path += ` Q${bend.x},${bend.y} ${(bend.x + next.x) / 2},${(bend.y + next.y) / 2}`
  }
  const last = points[points.length - 1]
  return path + ` L${last.x},${last.y}`
}

/** A self-link follows its card. Parallel links keep separate lanes even after a drag. */
export function connection(line: LayoutLine, layout: Layout, from: Box, to: Box, mirror: boolean) {
  const original = layout.positions[line.from], target = layout.positions[line.to]
  const label = layout.labels[line.id], offset = layout.offsets[line.id]
  if (line.from === line.to) {
    const x = from.x + from.width / 2, bottom = from.y + from.height
    const y = label ? label.y + from.y - original.y : bottom + 20
    const spread = (mirror ? -1 : 1) * Math.min(from.width / 2 - 8, 68 + (y - bottom) / 6)
    const d = `M${x - spread},${bottom} Q${x - spread},${y} ${x},${y} T${x + spread},${bottom}`
    return { d, center: { x, y } }
  }
  const route = layout.routes[line.id]
  if (route && original.x === from.x && original.y === from.y && target.x === to.x && target.y === to.y) {
    return { d: pathThrough(route), center: label }
  }
  const forward = from.x + from.width / 2 <= to.x + to.width / 2
  const startX = forward ? from.x + from.width : from.x, endX = forward ? to.x : to.x + to.width
  const startY = from.y + from.height / 2, endY = to.y + to.height / 2
  const pull = Math.max(32, Math.abs(endX - startX) / 2) * (forward ? 1 : -1)
  const bend = offset * 4 / 3
  const d = `M${startX},${startY} C${startX + pull},${startY + bend} ${endX - pull},${endY + bend} ${endX},${endY}`
  return { d, center: { x: (startX + endX) / 2, y: (startY + endY) / 2 + offset } }
}
