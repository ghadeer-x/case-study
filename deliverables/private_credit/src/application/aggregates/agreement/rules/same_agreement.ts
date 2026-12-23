/**
 * Every record a term names belongs to the same agreement.
 * A term belongs to an agreement directly, or through the record it belongs to, as the Suite marks with `contains`: a
 * margin step through its price, a limit through its covenant, a letter's change through the letter. A record whose chain
 * cannot be followed belongs to no agreement.
 * @module
 */
import type { Change, ObjectName, ObjectView, Rule } from '@a27/ontology-sdk/rules'
import type { RecordId } from '@a27/ontology-sdk/values'
import type { Terms } from '#application/aggregates/agreement/rules/terms'

/** The Suite refuses a cycle. The bound only keeps a broken release from looping. */
const DEEPEST = 16

/** The agreement a record belongs to. Nothing when it belongs to none. */
export function agreementOf(view: ObjectView, id: string | null | undefined): RecordId<'facilities.agreement'> | undefined {
  for (let step = 0; id && step < DEEPEST; step++) {
    if (view.one('facilities.agreement', id as RecordId<'facilities.agreement'>)) return id as RecordId<'facilities.agreement'>
    id = view.container(id)?.id
  }
}

export const sameAgreement = <K extends ObjectName>(terms: (change: Change<K>) => Terms | undefined): Rule<Change<K>> => ({
  key: 'other_agreement',
  words: {
    en: 'This record belongs to a different agreement. Choose one from this agreement',
    ar: 'هذا السجل يتبع اتفاقية أخرى. اختر سجلاً من هذه الاتفاقية',
  },
  holds: change => {
    const found = terms(change)
    if (!found?.agreement) return undefined
    return found.names.every(id => id == null || agreementOf(change.scope.view, id) === found.agreement)
  },
})
