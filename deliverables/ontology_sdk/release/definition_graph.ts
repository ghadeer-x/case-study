/** Graph identifiers are local to one compilation. A node points back to its defining source. @module */
export type DefinitionNode = Readonly<{
  id: string
  kind: string
  path: string
  pointer: string
}>
export type DefinitionEdge = Readonly<{ from: string; kind: string; to: string }>
export type DefinitionGraph = Readonly<{
  nodes: readonly DefinitionNode[]
  edges: readonly DefinitionEdge[]
}>
