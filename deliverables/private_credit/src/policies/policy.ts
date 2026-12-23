/** How a credit policy is written and decided. Each requirement carries its own test of the facts. @module */
import type { ActionPolicy, AppliedPolicy, PolicyRequirement, PolicyText, Result } from '@a27/ontology-sdk/rules'

/** Traceable regulatory or governance provenance attached to code policies and compliance checks. */
export type RegulatoryBasis = Readonly<{
  authority: 'SAMA' | 'CMA' | 'IFRS' | 'ShariahCommittee' | 'SignedAgreement'
  article_ref: string
  policy_version: string
  effective_date: string
  simulation: boolean
}>

export type CreditPolicy<Facts> = Omit<ActionPolicy, 'requires'> & Readonly<{
  regulatory?: RegulatoryBasis
  requires: readonly (PolicyRequirement & Readonly<{
    passes(facts: Facts): boolean
    /** What to tell the person when it is not met. */ refusal: PolicyText
  }>)[]
}>

export const definePolicy = <Facts>(policy: CreditPolicy<Facts>): CreditPolicy<Facts> => Object.freeze(policy)

/** Every requirement the facts do not meet. Absent facts meet none. */
export function unmet<Facts>(policy: CreditPolicy<Facts>, facts: Facts | undefined): string[] {
  return policy.requires.filter(item => !facts || !item.passes(facts)).map(item => item.key)
}

/** Accept the facts, or refuse with the words of every requirement they do not meet. */
export function decide<Facts>(policy: CreditPolicy<Facts>, facts: Facts | undefined): Result<void> {
  if (facts === undefined) {
    return {
      ok: false, error: 'invalid',
      reasons: policy.requires.map(({ key, refusal }) => ({ key, label: refusal })),
    }
  }
  const keys = unmet(policy, facts)
  return keys.length ? { ok: false, error: 'invalid', reasons: policy.requires.flatMap(({ key, refusal }) =>
    keys.includes(key) ? [{ key, label: refusal }] : []) } : { ok: true, value: undefined }
}

export const applied = ({ key, version }: AppliedPolicy): AppliedPolicy => ({ key, version })
