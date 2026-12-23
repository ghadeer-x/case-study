/**
 * The adapter for `@dagrejs/dagre`. Naseej imports dagre only from this module, and only for positions:
 * dagre draws nothing, so focus, themes and Arabic text stay with the components.
 * @module
 */
import { Graph, layout } from '@dagrejs/dagre'

export type LayeredNode = Readonly<{ id: string; width: number; height: number }>
export type LayeredEdge = Readonly<{ id: string; from: string; to: string; labelSize?: { width: number; height: number } }>
export type Point = Readonly<{ x: number; y: number }>
export type Layered = Readonly<{
  /** The top left corner of each node. */ nodes: Readonly<Record<string, Point>>
  /** The points each edge passes, from its source to its target. */ edges: Readonly<Record<string, readonly Point[]>>
  /** The center of each label box. */ labels: Readonly<Record<string, Point>>
  width: number
  height: number
}>

/** Nodes in ranks from left to right. An edge goes from a node to one in a later rank where it can. */
export function layered(nodes: readonly LayeredNode[], edges: readonly LayeredEdge[], spacing: { node: number; rank: number }): Layered {
  const graph = new Graph({ multigraph: true })
  graph.setGraph({ rankdir: 'LR', nodesep: spacing.node, ranksep: spacing.rank, edgesep: 8, marginx: 0, marginy: 0 })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const { id, width, height } of nodes) graph.setNode(id, { width, height })
  for (const { id, from, to, labelSize } of edges) {
    if (from !== to || labelSize) graph.setEdge(from, to, labelSize ? { ...labelSize, labelpos: 'c' } : {}, id)
  }
  layout(graph)
  const placed: Record<string, Point> = {}, routed: Record<string, readonly Point[]> = {}, labels: Record<string, Point> = {}
  for (const { id, width, height } of nodes) {
    const { x, y } = graph.node(id)
    placed[id] = { x: x - width / 2, y: y - height / 2 }
  }
  for (const edge of graph.edges()) {
    if (!edge.name) continue
    const { x, y, points } = graph.edge(edge) as { x?: number; y?: number; points?: Point[] }
    if (x !== undefined && y !== undefined) labels[edge.name] = { x, y }
    // A self-edge's Dagre waypoints can miss the card. The renderer uses its label center instead.
    if (edge.v !== edge.w && points) routed[edge.name] = points.map(({ x, y }) => ({ x, y }))
  }
  const { width = 0, height = 0 } = graph.graph()
  return { nodes: placed, edges: routed, labels, width, height }
}
