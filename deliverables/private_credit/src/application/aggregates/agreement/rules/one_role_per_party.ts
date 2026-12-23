/** One organization may hold several roles on an agreement, but each role once. A withdrawn party no longer holds it. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const oneRolePerParty: Rule<Change<'facilities.agreement_party'>> = {
  key: 'one_role_per_party',
  words: { en: 'This organization already holds this role on this agreement', ar: 'تشغل هذه الجهة هذا الدور في الاتفاقية بالفعل' },
  holds: ({ proposed, scope }) => scope.unique(proposed, ['agreement', 'party', 'role']),
}
