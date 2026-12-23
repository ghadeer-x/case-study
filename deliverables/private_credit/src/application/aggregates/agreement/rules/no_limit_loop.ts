/** A covenant limit never replaces itself, directly or through other limits. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const noLimitLoop: Rule<Change<'facilities.covenant_limit'>> = {
  key: 'limit_loop',
  words: { en: 'A limit cannot replace itself, directly or through other limits', ar: 'لا يمكن أن يحل الحدّ محل نفسه، مباشرة أو عبر حدود أخرى' },
  holds: ({ proposed, scope }) => scope.acyclic(proposed, 'overrides'),
}
