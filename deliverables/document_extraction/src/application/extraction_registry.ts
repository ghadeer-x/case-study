/**
 * The extraction contexts this client knows. Each business context registers once; which ones a person can use
 * is decided against the installed Suite every time it is asked.
 *
 * Rules:
 * - Registration checks only the shape. Access and targets are checked on each request, because an
 *   activation or a changed grant can alter them after start-up. (AGENTS.md)
 * - A refused registration or binding returns an explicit failure and leaves the registry unchanged.
 * @module
 */
import type { AppError, Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import { bindContext, type BoundContext } from '#domain/contracts/bind_context'
import type { ExtractionContext } from '#domain/contracts/extraction_context'
import { validateContext } from '#domain/contracts/validate_context'
import type { InstalledBlueprints } from '#application/ports/outbound/installed_blueprints'

/** Releases one registration. Releasing twice, or after a replacement, changes nothing. */
export type Release = () => void

export type Availability = Readonly<{ key: string } & ({ ok: true; bound: BoundContext } | { ok: false; error: AppError })>

export class ExtractionRegistry {
  readonly #contexts = new Map<string, ExtractionContext>()

  register(context: ExtractionContext): Result<Release> {
    const valid = validateContext(context)
    if (!valid.ok) return valid
    if (this.#contexts.has(context.key)) return refused('duplicate_context', context.key)
    this.#contexts.set(context.key, context)
    return { ok: true, value: () => { if (this.#contexts.get(context.key) === context) this.#contexts.delete(context.key) } }
  }

  context(key: string): ExtractionContext | undefined {
    return this.#contexts.get(key)
  }

  /** Every registered context, with why it is unavailable when it is. In registration order. */
  availability(installed: InstalledBlueprints): readonly Availability[] {
    return [...this.#contexts.values()].map(context => {
      const bound = bindContext(context, installed.blueprint(context.blueprint.id), installed.mayPropose(context.blueprint.id))
      return bound.ok ? { key: context.key, ok: true, bound: bound.value } : { key: context.key, ok: false, error: bound.error }
    })
  }

  /** Only the contexts the current person can use against the installed Suite. */
  usable(installed: InstalledBlueprints): readonly BoundContext[] {
    return this.availability(installed).flatMap(row => row.ok ? [row.bound] : [])
  }
}

/** Register a host's contexts together. When one is refused, the ones registered before it are released. */
export function registerContexts(registry: ExtractionRegistry, contexts: readonly ExtractionContext[]): Result<Release> {
  const release: Release[] = []
  const dispose = () => { while (release.length) release.pop()?.() }
  for (const context of contexts) {
    const registered = registry.register(context)
    if (!registered.ok) {
      dispose()
      return registered
    }
    release.push(registered.value)
  }
  return { ok: true, value: dispose }
}
