/**
 * Terms change only while their agreement is in review. A released agreement changes only by reopening its review.
 * A term whose agreement cannot be found is refused without a reason.
 * @module
 */
import type { Change, ObjectName, Rule } from '@a27/ontology-sdk/rules'
import type { Terms } from '#application/aggregates/agreement/rules/terms'

export const inReview = <K extends ObjectName>(terms: (change: Change<K>) => Terms | undefined): Rule<Change<K>> => ({
  key: 'terms_in_review',
  words: null,
  holds: change => {
    const found = terms(change)
    return !!found && change.scope.view.one('facilities.agreement', found.agreement)?.state === 'in_review'
  },
})
