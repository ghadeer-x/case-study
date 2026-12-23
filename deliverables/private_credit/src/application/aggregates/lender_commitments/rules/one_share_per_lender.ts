/** A lender holds one share in each facility. Later changes move it by transfer. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const oneSharePerLender: Rule<Change<'lender_commitments.lender_commitment'>> = {
  key: 'one_share_per_lender',
  words: { en: 'This lender already has a share in this facility', ar: 'لهذا المُقرض حصة في هذا التسهيل بالفعل' },
  holds: ({ proposed, scope }) => scope.unique(proposed, ['commitment_facility', 'commitment_lender']),
}
