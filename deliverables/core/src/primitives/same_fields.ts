/** Compare a set of declared fields independently of their order. @module */
export function sameFields(value:unknown, expected:readonly string[]) {
  if (!Array.isArray(value) || value.length !== expected.length) return false
  return expected.every(key => value.includes(key))
}
