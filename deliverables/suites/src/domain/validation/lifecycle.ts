/**
 * Check transitions, field types and authoring references without executing a record mutation.
 * Which values may stand together is a rule, so it lives in the owning area's code and never here.
 * @module
 */
import { documentId, entries, list, mapping, names, pointer, strings, type SuiteDocument } from '#domain/model'
import { validateActionRequirements } from '#domain/validation/action_requirements'
import type { BehaviorReferences } from '#domain/validation/behavior_references'
import { validateLiteral } from '#domain/validation/literals'
import { validateWorkFields } from '#domain/validation/work'

/** Every unit a field can state, with the types that can hold it. */
export const units: Record<string, string[]> = {
  currency_code: ['text'], percent: ['integer', 'decimal'], byte: ['integer'], pixel: ['integer'],
}

export function validateLifecycle(doc: SuiteDocument, refs: BehaviorReferences) {
  validateActionRequirements(doc, refs)
  for (const [name, object] of entries(doc.data.objects)) {
    const type = doc.name + '.' + name
    const base = pointer('objects', name)
    if (object.work) validateWorkFields(doc, refs, type, base, object)
    strings(object.expects).forEach((expected, i) => {
      const at = base + pointer('expects', i)
      if (!refs.link(doc, at, 'object:' + type, 'expects', 'object:' + doc.name + '.' + expected)) return
      const links = entries(refs.objects.get(doc.name + '.' + expected)?.relationships).filter(([, row]) => names(row.target).includes(name))
      if (links.length !== 1) refs.report(doc, at, 'unlinked_expectation', expected + ' must have one relationship to ' + name)
    })
    for (const [key, property] of entries(object.properties)) {
      // An amount kept as free text accepts any words. The unit says what the value means, so it fixes the type.
      const types = property.unit === undefined ? undefined : units[String(property.unit)]
      if (property.unit !== undefined && !types?.includes(String(property.type))) {
        refs.report(doc, base + pointer('properties', key, 'unit'), 'invalid_unit',
          types ? `A ${property.unit} must be ${types.join(' or ')}` : `Unknown unit ${property.unit}`)
      }
      // Personal data is words a person typed. A number, date, choice or code says nothing about who someone is.
      if (property.pii !== undefined && (property.type !== 'text' || property.unit !== undefined)) {
        refs.report(doc, base + pointer('properties', key, 'pii'), 'invalid_pii', 'Only free text can hold personal data')
      }
      if ('default' in property) {
        validateLiteral(doc, refs.report, base + pointer('properties', key, 'default'), object, key, property.default)
      }
    }
    for (const [name, state] of entries(object.states)) {
      const path = base + pointer('states', name)
      const id = 'state:' + type + '.' + name
      if (state.state_group) refs.link(doc, path + '/state_group', id, 'group', 'state_group:' + state.state_group)
      for (const field of ['locks', 'required']) {
        strings(state[field]).forEach((key, i) => refs.field(doc, path + pointer(field, i), id, field, type, key))
      }
    }
    const actions = entries(object.actions)
    const derived = new Set(actions.flatMap(([, action]) => strings(action.derives)))
    for (const [name, action] of actions) {
      const id = 'action:' + type + '.' + name
      const path = base + pointer('actions', name)
      for (const direction of ['from', 'to']) {
        const value = action[direction]
        names(value).forEach((state, i) => {
          if (direction === 'from' && state === 'new') return
          const at = path + pointer(direction) + (Array.isArray(value) ? pointer(i) : '')
          refs.link(doc, at, id, direction, 'state:' + type + '.' + state)
        })
      }
      strings(action.derives).forEach((key, i) => refs.field(doc, path + pointer('derives', i), id, 'derives', type, key))
      strings(action.writes).forEach((key, i) => {
        const at = path + pointer('writes', i)
        if (derived.has(key)) {
          refs.report(doc, at, 'derived_field_write', key + ' is calculated and cannot be typed')
        }
        refs.field(doc, at, id, 'writes', type, key)
      })
    }
  }
}
