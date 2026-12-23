/** How a rule for one kind of term change is made: what that kind states and what it leaves out. @module */
import type { Change, PolicyText, Rule } from '@a27/ontology-sdk/rules'

type Kind = 'margin' | 'commitment' | 'maturity'

/** The rule for one kind. A change of another kind passes it. */
export const changeKind = (kind: Kind, key: string, words: PolicyText,
  required: readonly string[], forbidden: readonly string[]): Rule<Change<'facilities.term_change'>> => ({
  key, words,
  holds: ({ proposed: { values, links } }) => {
    if (values.changed_term !== kind) return true
    const stated: Readonly<Record<string, unknown>> = { ...values, ...links }
    return required.every(name => stated[name] != null) && forbidden.every(name => stated[name] == null)
  },
})
