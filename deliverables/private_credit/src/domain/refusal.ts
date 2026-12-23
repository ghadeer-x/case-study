/**
 * Turn a broken rule, or a fact that cannot be read, into the refusal a person sees.
 * Rules:
 * - A refusal carries the key and words of the rule it names. A rule with no words refuses without a reason.
 * @module
 */
import type { Reason, Refused, Rule } from '@a27/ontology-sdk/rules'

/** The refusal for a rule, or for a reason that is not a check, such as facts the caller cannot see. */
export function refuse(named: Reason | Rule<never>): Refused {
  if ('label' in named) return { ok: false, error: 'invalid', reasons: [named] }
  return named.words ? { ok: false, error: 'invalid', reasons: [{ key: named.key, label: named.words }] } : { ok: false, error: 'invalid' }
}
