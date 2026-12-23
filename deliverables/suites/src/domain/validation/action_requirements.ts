/** An Action that only runs as the effect of another must name directly executable ones. @module */
import { entries, mapping, pointer, type SuiteDocument } from '#domain/model'
import type { BehaviorReferences } from '#domain/validation/behavior_references'

export function validateActionRequirements(doc: SuiteDocument, refs: BehaviorReferences) {
  for (const [object, definition] of entries(doc.data.objects)) {
    for (const [name, action] of entries(definition.actions)) {
      if (!action.requires_action) continue
      const subject = 'action:' + doc.name + '.' + object + '.' + name
      const at = pointer('objects', object, 'actions', name, 'requires_action')
      for (const cause of [action.requires_action].flat()) {
        const owner = 'action:' + doc.name + '.' + cause
        if (!refs.link(doc,at,subject,'requires_action',owner)) continue
        const [target,permission] = String(cause).split('.')
        const parent = mapping(mapping(refs.objects.get(doc.name + '.' + target)?.actions)[permission])
        if (parent.requires_action || subject === owner) {
          refs.report(doc,at,'invalid_action_owner','Effects require a directly executable action in the same blueprint')
        }
      }
    }
  }
}
