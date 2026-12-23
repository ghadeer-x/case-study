/** A published decision has a complete ordered list and a fixed meaning for each fact. @module */
import { isCurrencyCode } from '@a27/ontology-sdk/values'
import { RULE_SEMANTICS, type Rule, type RuleContract, type RuleDraft, type RuleVersion } from '#domain/model'
import { fields, measure } from '#domain/operands'

const MAX_CONTRACT_FACTS = 128
const MAX_RULES_PER_VERSION = 256
const MAX_FREEZE_NODES = 4096

const named = (id: unknown) => typeof id === 'string' && id.trim() !== ''
const positive = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0
const distinct = (items: readonly unknown[]) => new Set(items).size === items.length

function validContract(contract: RuleContract) {
  if (!fields(contract, 'action', 'facts') || !named(contract.action) || !Array.isArray(contract.facts)
    || contract.facts.length > MAX_CONTRACT_FACTS) return false
  for (const fact of contract.facts) {
    if (!fact || !named(fact.id) || !named(fact.source) || !positive(fact.version)) return false
    const base = ['id', 'source', 'version', 'type']
    if (fact.type === 'money' && fields(fact, ...base, 'currency') && isCurrencyCode(fact.currency)) continue
    if (fact.type === 'integer' && fields(fact, ...base, 'unit') && named(fact.unit)) continue
    if (fact.type === 'choice' && fields(fact, ...base, 'choices') && Array.isArray(fact.choices)
      && fact.choices.length && [...fact.choices].every(named) && distinct(fact.choices)) continue
    return false
  }
  return distinct(contract.facts.map(f => f.id))
}

function sameContract(current: RuleContract, issued: RuleContract) {
  if (current.action !== issued.action || current.facts.length !== issued.facts.length) return false
  return current.facts.every(fact => {
    const other = issued.facts.find(f => f.id === fact.id)
    if (!other || fact.source !== other.source || fact.version !== other.version) return false
    if (fact.type === 'money') return other.type === 'money' && fact.currency === other.currency
    if (fact.type === 'integer') return other.type === 'integer' && fact.unit === other.unit
    return other.type === 'choice' && fact.choices.length === other.choices.length
      && fact.choices.every(choice => other.choices.includes(choice))
  })
}

/** Only compare boundaries within the same fact (sorted by position, bounded by MAX_RULES_PER_VERSION). */
function conflict(limits: ReadonlyMap<Rule, bigint>) {
  const byFact = new Map<string, Array<{ rule: Rule; limit: bigint }>>()
  for (const [rule, limit] of limits) {
    const group = byFact.get(rule.fact)
    if (group) group.push({ rule, limit })
    else byFact.set(rule.fact, [{ rule, limit }])
  }
  for (const group of byFact.values()) {
    if (group.length < 2) continue
    group.sort((x, y) => x.rule.position - y.rule.position)
    for (let i = 0; i < group.length; i++) {
      const { rule: first, limit: a } = group[i]
      const left = first.when
      for (let j = i + 1; j < group.length; j++) {
        const { rule: next, limit: b } = group[j]
        const right = next.when
        if (left && right && left.fact === right.fact && left.is !== right.is) continue
        if (first.operator !== next.operator) {
          if (first.operator === 'minimum' ? a > b : a < b) return 'contradiction'
        } else if (!left || left.fact === right?.fact) {
          if (first.operator === 'minimum' ? a >= b : a <= b) return 'unreachable_rule'
        }
      }
    }
  }
}

const draftKeys = ['id', 'version', 'mode', 'rules']

function invalid(contract: RuleContract, draft: RuleDraft) {
  if (!validContract(contract)) return 'invalid_contract'
  if (!named(draft.id) || !positive(draft.version) || !Array.isArray(draft.rules)
    || draft.rules.length > MAX_RULES_PER_VERSION
    || draft.mode !== (draft.rules.length ? 'rules' : 'none')) return 'invalid_draft'
  const limits = new Map<Rule, bigint>()
  for (const rule of draft.rules as readonly Rule[]) {
    const hasWhen = rule && Object.hasOwn(rule, 'when')
    if (!fields(rule, 'id', 'key', 'position', 'fact', 'operator', 'value', ...hasWhen ? ['when'] : [])
      || !named(rule.id) || !named(rule.key) || !positive(rule.position)
      || (rule.operator !== 'minimum' && rule.operator !== 'maximum')) return 'invalid_rule'
    if (hasWhen) {
      const when = rule.when
      if (!fields(when, 'fact', 'is') || typeof when.is !== 'string') return 'invalid_condition'
      const condition = contract.facts.find(f => f.id === when.fact)
      if (condition?.type !== 'choice' || !condition.choices.includes(when.is)) return 'invalid_condition'
    }
    const fact = contract.facts.find(f => f.id === rule.fact)
    if (!fact) return 'unknown_fact'
    const limit = measure(fact, rule.value)
    if (!limit || limit.units <= 0n) return 'invalid_operand'
    limits.set(rule, limit.units)
  }
  if (!distinct(draft.rules.map(r => r.id)) || !distinct(draft.rules.map(r => r.key))
    || !distinct(draft.rules.map(r => r.position))) return 'duplicate_rule'
  return conflict(limits)
}

/** Iteratively copy and freeze validated plain data (bounded, non-recursive per DEV-STD-007 Rule 1). */
function immutable<T>(data: T): T {
  if (!data || typeof data !== 'object') return data
  const root: unknown = Array.isArray(data) ? new Array(data.length) : {}
  const toFreeze: object[] = [root as object]
  const stack: Array<{ source: object; target: object }> = [{ source: data as object, target: root as object }]
  let visited = 1

  while (stack.length > 0) {
    const { source, target } = stack.pop()!
    if (Array.isArray(source)) {
      const targetArr = target as unknown[]
      for (let i = 0; i < source.length; i++) {
        const item = source[i]
        if (!item || typeof item !== 'object') {
          targetArr[i] = item
          continue
        }
        if (++visited > MAX_FREEZE_NODES) throw new Error('business_rules__errors__max_nodes_exceeded')
        const cloned: object = Array.isArray(item) ? new Array(item.length) : {}
        targetArr[i] = cloned
        toFreeze.push(cloned)
        stack.push({ source: item, target: cloned })
      }
    } else {
      const targetObj = target as Record<string, unknown>
      for (const [key, value] of Object.entries(source)) {
        if (!value || typeof value !== 'object') {
          targetObj[key] = value
          continue
        }
        if (++visited > MAX_FREEZE_NODES) throw new Error('business_rules__errors__max_nodes_exceeded')
        const cloned: object = Array.isArray(value) ? new Array(value.length) : {}
        targetObj[key] = cloned
        toFreeze.push(cloned)
        stack.push({ source: value, target: cloned })
      }
    }
  }

  for (let i = toFreeze.length - 1; i >= 0; i--) Object.freeze(toFreeze[i])
  return root as T
}

export function publishRules(contract: RuleContract, draft: RuleDraft) {
  const error = fields(draft, ...draftKeys) ? invalid(contract, draft) : 'invalid_draft'
  if (error) return { ok: false, error } as const
  const rules = [...draft.rules].sort((a, b) => a.position - b.position)
  const value = immutable<RuleVersion>({
    ...draft, contract, semantics: RULE_SEMANTICS, rules, ruleIds: rules.map(r => r.id),
  })
  return { ok: true, value } as const
}

/** Recheck all dependencies when a publication crosses storage or release boundaries. */
export function validateVersion(contract: RuleContract, version: RuleVersion): boolean {
  return fields(version, ...draftKeys, 'contract', 'semantics', 'ruleIds')
    && version.semantics === RULE_SEMANTICS && !invalid(contract, version)
    && validContract(version.contract) && sameContract(contract, version.contract)
    && Array.isArray(version.ruleIds) && version.ruleIds.length === version.rules.length
    && version.rules.every((rule, i) => rule.id === version.ruleIds[i] && (!i || version.rules[i - 1].position < rule.position))
}
