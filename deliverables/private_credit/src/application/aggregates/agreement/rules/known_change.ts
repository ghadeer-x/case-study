/** A term change is a change of margin, commitment or maturity. Any other is refused without a reason. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const knownChange: Rule<Change<'facilities.term_change'>> = {
  key: 'known_change',
  words: null,
  holds: ({ proposed: { values } }) => values.changed_term === 'margin' || values.changed_term === 'commitment' || values.changed_term === 'maturity',
}
