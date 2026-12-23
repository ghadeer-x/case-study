/**
 * What extraction needs to know about the installed Suite for the current person.
 *
 * Not here:
 * - The host reads the catalog and resolves grants through Suite Management.
 * @module
 */
import type { InstalledBlueprint } from '#domain/contracts/bind_context'

export interface InstalledBlueprints {
  /** The active members of a blueprint and their permanent IDs, by the blueprint's permanent ID. */
  blueprint(id: string): InstalledBlueprint | undefined
  /** Whether the current person may commit the Actions that create this blueprint's records. */
  mayPropose(id: string): boolean
}
