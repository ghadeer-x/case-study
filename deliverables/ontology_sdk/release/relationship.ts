/**
 * Accepted cardinalities of a Suite relationship.
 * @module
 */
const cardinalities = ['one_to_one', 'one_to_many', 'many_to_one', 'many_to_many'] as const

export type RelationshipCardinality = (typeof cardinalities)[number]

export function isRelationshipCardinality(value: unknown): value is RelationshipCardinality {
  return cardinalities.some(cardinality => cardinality === value)
}
