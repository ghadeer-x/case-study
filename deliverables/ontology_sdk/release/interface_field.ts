/** Types shared by Suite compilation and installation for fields supplied by the engine. @module */
type Fields = Readonly<Record<string, unknown>>

const engineTypes = new Map([
  ['id', 'uuid'], ['object_type', 'uuid'], ['state', 'uuid'], ['state_group', 'text'], ['user', 'uuid'],
])

export function intrinsicFieldType(name: string) {
  return engineTypes.get(name)
}

export function intrinsicFields(object: Fields) {
  const names = ['id', 'object_type']
  if (object.states && typeof object.states === 'object' && Object.keys(object.states).length) names.push('state', 'state_group')
  if (object.per_user) names.push('user')
  return names
}

/** Every interface field declares its type. Only the engine supplies identity and lifecycle fields. */
export function validInterfaceField(name: string, declaration: Fields) {
  if (typeof declaration.type !== 'string' || !declaration.type) return false
  const type = intrinsicFieldType(name)
  if (!type) return declaration.type !== 'uuid'
  return declaration.type === type && !declaration.many && !declaration.optional &&
    Object.keys(declaration).every(key => key === 'type' || key === 'many' || key === 'optional')
}

/** Resolve an implementation only when it provides the shape promised to readers. */
export function interfaceValueType(name: string, expected: Fields, intrinsic: readonly string[], property: Fields) {
  const builtin = intrinsicFieldType(name)
  if (intrinsic.includes(name)) return property.type ? undefined : builtin
  if (builtin || typeof property.type !== 'string') return undefined
  if (property.type !== expected.type || property.unit !== expected.unit || !!property.many !== !!expected.many ||
      (property.optional && !expected.optional)) return undefined
  return property.type
}
