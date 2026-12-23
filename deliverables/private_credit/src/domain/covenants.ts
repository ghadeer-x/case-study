/** Determine the contractual threshold for one covenant, then compare the reported decimal exactly. @module */
import { compareDecimals, isDecimal, validDay } from '@a27/ontology-sdk/values'
import { covers, type Period } from '#domain/period'

export type Limit = Period & {
  id: string
  threshold: string
  overrides?: string | null
  amendment?: Period
}

/** Why no single limit can be named. Each needs a different next step, so none is reported as another. */
export type NoLimit = 'no_limit' | 'conflicting_limits' | 'incomplete_terms'
type Selected = Readonly<{ ok: true; value: Limit }> | Readonly<{ ok: false; error: NoLimit }>
const refuse = (error: NoLimit): Selected => ({ ok: false, error })

/** An active replacement supersedes its whole chain, even when an intermediate letter has expired. */
export function effectiveLimit(limits: readonly Limit[], day: string): Selected {
  if (!validDay(day)) return refuse('incomplete_terms')
  const byId = new Map(limits.map(limit => [limit.id, limit]))
  const active: Limit[] = []
  const replaced = new Set<string>()
  for (const limit of limits) {
    const applies = covers(limit, day)
    const letter = limit.amendment ? covers(limit.amendment, day) : true
    if (applies === undefined || letter === undefined) return refuse('incomplete_terms')
    if (!applies || !letter) continue
    active.push(limit)
    const visited = new Set([limit.id])
    let previous = limit.overrides
    while (previous != null) {
      const parent = byId.get(previous)
      if (!parent || visited.has(previous)) return refuse('incomplete_terms')
      visited.add(previous)
      replaced.add(previous)
      previous = parent.overrides
    }
  }
  const current = active.filter(limit => !replaced.has(limit.id))
  if (current.length === 1) return { ok: true, value: current[0] }
  return refuse(current.length ? 'conflicting_limits' : 'no_limit')
}

/** Every comparison a covenant may state. "Below" and "above" exclude the limit itself. */
const COMPARISONS = {
  lte: (order: number) => order <= 0,
  gte: (order: number) => order >= 0,
  lt: (order: number) => order < 0,
  gt: (order: number) => order > 0,
}
export type Comparison = keyof typeof COMPARISONS

/** Compare bounded exact decimals without binary floating-point drift. */
export function assessRatio(observed: string, operator: Comparison, threshold: string) {
  if (typeof observed !== 'string' || typeof threshold !== 'string' ||
      !isDecimal(observed) || !isDecimal(threshold)) return
  return COMPARISONS[operator](compareDecimals(observed, threshold)) ? 'compliant' : 'exception'
}
