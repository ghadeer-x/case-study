/**
 * The base of every credit class that reads a record the engine has already checked against its Suite.
 * Rules:
 * - The engine checks field types, required fields, links and whole values first. A class reads the record whole, and
 *   its object's rules are named in its binding. (domain/rules, application/aggregates)
 * @module
 */
import { Money } from '@a27/ontology-sdk/values'

export type CheckedInput = Readonly<{ id: string; values: object; links: object }>

export abstract class CheckedRecord {
  protected constructor(record: CheckedInput, state?: string | null) {
    const target = this as Record<string, unknown>
    for (const [key, value] of Object.entries(record.values)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
      target[key] = value
    }
    for (const [key, value] of Object.entries(record.links)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype' || Object.hasOwn(record.values, key)) continue
      target[key] = value
    }
    target.id = record.id
    if (state) target.state = state
  }
}

/** The money a group holds, or null when its fields are empty. */
export function moneyOf(amount: unknown, currency: unknown): Money | null {
  return amount == null ? null : Money.of(amount, currency) ?? null
}
