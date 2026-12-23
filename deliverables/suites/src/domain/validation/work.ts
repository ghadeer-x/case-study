/** Work is a projection of authorized records. Date-only observations are distinct from due times. @module */
import { mapping, pointer, strings, type Mapping, type SuiteDocument } from '#domain/model'
import type { BehaviorReferences } from '#domain/validation/behavior_references'

export function validateWorkFields(doc: SuiteDocument, refs: BehaviorReferences, type: string, base: string, object: Mapping) {
  const contracts = strings(object.implements)
  const work = mapping(object.work)
  if (!contracts.includes('work_item')) {
    return refs.report(doc, base + '/work', 'invalid_work_item', 'Only a work_item may declare work fields.')
  }
  if ([contracts.includes('schedule'), work.due, work.date].filter(Boolean).length > 1) {
    return refs.report(doc, base + '/work', 'invalid_work_item', 'Choose one schedule, due time or calendar date.')
  }
  const properties = mapping(object.properties)
  for (const [role, field] of Object.entries(work)) {
    const expected = role === 'assignee' ? 'text' : role === 'due' ? 'date_time' : 'date'
    const property = mapping(properties[String(field)])
    const path = base + pointer('work', role)
    if (field === 'title' || property.type !== expected || property.many || property.unit) {
      refs.report(doc, path, 'invalid_work_field', `Expected a single ${expected} property for ${role}.`)
    } else {
      refs.link(doc, path, 'object:' + type, 'work_' + role, 'property:' + type + '.' + field)
    }
  }
}
