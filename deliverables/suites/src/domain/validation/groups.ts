/**
 * Check value types and the fields an object groups into each one. Which part values may stand together is decided by
 * the type's class in code, never here.
 * Rules:
 * - Each part of a value names one field of the object, of the part's type. A field belongs to one value at most.
 * - A value is whole: its fields are all required or all optional.
 * - A grouped field states no unit. The value type says what each part means.
 * @module
 */
import { entries, mapping, pointer, type Mapping, type Report, type SuiteDocument } from '#domain/model'
import { units } from '#domain/validation/lifecycle'

export function valueTypesIn(documents: readonly SuiteDocument[]) {
  const types = new Map<string, Mapping>()
  for (const doc of documents) {
    if (doc.kind !== 'shared') continue
    for (const [name, type] of entries(doc.data.value_types)) types.set(name, mapping(type.parts))
  }
  return types
}

export function validateValueTypes(doc: SuiteDocument, report: Report) {
  for (const [name, type] of entries(doc.data.value_types)) {
    for (const [part, declaration] of entries(type.parts)) {
      if (declaration.unit !== undefined && !units[String(declaration.unit)]?.includes(String(declaration.type))) {
        report(doc, pointer('value_types', name, 'parts', part, 'unit'), 'invalid_unit', `Unknown unit ${String(declaration.unit)} for ${String(declaration.type)}`)
      }
    }
  }
}

export function validateGroups(doc: SuiteDocument, types: Map<string, Mapping>, report: Report) {
  for (const [name, object] of entries(doc.data.objects)) {
    const properties = mapping(object.properties)
    const grouped = new Set<string>()
    for (const [group, declaration] of entries(object.groups)) {
      const at = pointer('objects', name, 'groups', group)
      const parts = types.get(String(declaration.type))
      if (!parts) {
        report(doc, at + '/type', 'unknown_value_type', `No value type ${String(declaration.type)}`)
        continue
      }
      const bound = Object.entries(declaration).filter(([key]) => key !== 'type')
      for (const part of Object.keys(parts)) {
        if (!bound.some(([key]) => key === part)) report(doc, at, 'invalid_group', `Missing the ${part} part`)
      }
      const optional = new Set<boolean>()
      for (const [part, field] of bound) {
        const path = at + '/' + part
        const expected = mapping(parts[part])
        const property = mapping(properties[String(field)])
        if (!Object.hasOwn(parts, part)) {
          report(doc, path, 'invalid_group', `${String(declaration.type)} has no ${part} part`)
        } else if (!Object.hasOwn(properties, String(field)) || property.type !== expected.type || property.many) {
          report(doc, path, 'invalid_group', `${String(field)} must be a single ${String(expected.type)} field`)
        } else if (grouped.has(String(field))) {
          report(doc, path, 'invalid_group', `${String(field)} already belongs to a value`)
        } else if (property.unit !== undefined) {
          report(doc, pointer('objects', name, 'properties', String(field), 'unit'), 'invalid_unit',
            `The ${String(declaration.type)} value says what ${String(field)} means`)
        }
        grouped.add(String(field))
        optional.add(property.optional === true)
      }
      if (optional.size > 1) report(doc, at, 'invalid_group', 'A value is whole: its fields are all required or all optional')
    }
  }
}
