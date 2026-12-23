/**
 * Turn a broken rule, or a fact that cannot be read, into the refusal a person sees.
 * @module
 */
import type { Reason, Refused, Rule } from '@a27/ontology-sdk/rules'

export function refuse(named: Reason | Rule<never>): Refused {
  if ('label' in named) return { ok: false, error: 'invalid', reasons: [named] }
  return named.words ? { ok: false, error: 'invalid', reasons: [{ key: named.key, label: named.words }] } : { ok: false, error: 'invalid' }
}
