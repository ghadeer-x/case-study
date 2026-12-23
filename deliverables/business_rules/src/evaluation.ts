/** Evaluate only the authorized facts needed up to the first refusal. Never expose malformed inputs. @module */
import { RULE_SEMANTICS, type Decision, type RuleContract, type RuleResult, type RuleVersion } from '#domain/model'
import { measure } from '#domain/operands'
import { validateVersion } from '#domain/publication'

export function evaluateRules(
  contract: RuleContract, version: RuleVersion, facts: Readonly<Record<string, unknown>>,
): Decision {
  const results: RuleResult[] = []
  const base = {
    id: typeof version?.id === 'string' ? version.id : '',
    version: Number.isSafeInteger(version?.version) ? version.version : 0,
    semantics: RULE_SEMANTICS, results,
  }
  if (!validateVersion(contract, version)) return { ...base, status: 'indeterminate' }
  const read = (id: string) => facts && Object.hasOwn(facts, id) ? facts[id] : undefined
  for (const rule of version.rules) {
    const identity = { ruleId: rule.id, key: rule.key }
    function unavailable(): Decision {
      results.push({ ...identity, status: 'indeterminate' })
      return { ...base, status: 'indeterminate', ruleId: rule.id }
    }
    if (rule.when) {
      const choice = contract.facts.find(f => f.id === rule.when!.fact)
      const value = read(rule.when.fact)
      if (choice?.type !== 'choice' || typeof value !== 'string' || !choice.choices.includes(value)) return unavailable()
      if (value !== rule.when.is) {
        results.push({ ...identity, status: 'not_applicable' })
        continue
      }
    }
    const fact = contract.facts.find(f => f.id === rule.fact)!
    const actual = measure(fact, read(fact.id))
    if (!actual) return unavailable()
    const limit = measure(fact, rule.value)!
    const passed = rule.operator === 'minimum' ? actual.units >= limit.units : actual.units <= limit.units
    results.push({ ...identity, status: passed ? 'passed' : 'failed', actual: actual.value, expected: limit.value })
    if (!passed) return { ...base, status: 'failed', ruleId: rule.id }
  }
  return { ...base, status: 'passed' }
}
