/** Check authored scalar values against their resolved field without converting YAML types. @module */
import { isCurrencyCode, isDecimal, validDay } from '@a27/ontology-sdk/values'
import { entries, mapping, pointer, type Mapping, type Report, type SuiteDocument } from '#domain/model'

function accepts(property: Mapping, value: unknown) {
  if (value === null) return property.optional === true
  switch (property.type) {
    case 'text':
      if (typeof value !== 'string') return false
      return property.unit !== 'currency_code' || isCurrencyCode(value)
    case 'decimal':
      return isDecimal(value)
    case 'boolean': return typeof value === 'boolean'
    case 'integer':
      return typeof value === 'number' && Number.isSafeInteger(value)
    case 'choice': return typeof value === 'string' && Object.hasOwn(mapping(property.choices), value)
    case 'date':
      return typeof value === 'string' && validDay(value)
    default: return typeof value === 'string'
  }
}

export function validateLiteral(doc: SuiteDocument, report: Report, at: string, object: Mapping | undefined,
  name: string, value: unknown) {
  if (!object) return
  const property = mapping(mapping(object.properties)[name])
  const lifecycle = object.states && (name === 'state' || name === 'state_group')
  // Reference resolution reports missing fields. A relationship has no property literal type.
  if (!property.type && !lifecycle) return
  const valid = (item: unknown) => {
    if (!lifecycle) return accepts(property, item)
    if (name === 'state') return typeof item === 'string' && Object.hasOwn(mapping(object.states), item)
    return entries(object.states).some(([, state]) => state.state_group === item)
  }
  const check = (item: unknown, path: string) => {
    if (!valid(item)) report(doc, path, 'invalid_literal', 'Invalid ' + (property.type ?? name) + ' value for ' + name)
  }
  if (Array.isArray(value)) value.forEach((item, index) => check(item, at + pointer(index)))
  else check(value, at)
}
