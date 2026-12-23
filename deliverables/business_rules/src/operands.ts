/** Only typed, plain-data amounts can appear in a condition or a decision. @module */
import { Money } from '@a27/ontology-sdk/values'
import type { FactDefinition, Operand } from '#domain/model'

export function fields(value: unknown, ...keys: string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

/** The contract fixes a single unit per fact. Minor units preserve exact comparisons. */
export function measure(fact: FactDefinition, value: unknown): { units: bigint; value: Operand } | undefined {
  if (fact.type === 'integer' && typeof value === 'number' && Number.isSafeInteger(value)) {
    return { units: BigInt(value), value }
  }
  if (fact.type !== 'money' || !fields(value, 'amount', 'currency') || value.currency !== fact.currency) return
  const money = Money.of(value.amount, value.currency)
  if (money) return { units: money.minor, value: money.toJSON() }
}
