/**
 * The simple command, for an Action whose Suite says all there is: a move between states, with the fields it writes.
 * The engine has checked those against the Suite and the object's rules before it runs, so it has nothing to add.
 * @module
 */
import type { Result } from '#contracts/ontology_reader'
import type { ActionCommand, ActionOutcome, GeneratedAction, ObjectName } from '#rules/public_api'
import type { SuiteObjects } from '#generated/suite_objects'

type ActionName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['actions'], string>

export class StateChange<K extends ObjectName, A extends ActionName<K>> implements ActionCommand<K, A> {
  readonly action: GeneratedAction<K, A>

  constructor(action: GeneratedAction<K, A>) {
    this.action = action
  }

  execute(): Result<ActionOutcome<K>> {
    return { ok: true, value: {} }
  }
}
